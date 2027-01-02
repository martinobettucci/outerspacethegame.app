/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Vacuum bench: an animated research annex (sample carousel, cryostat, discharge cell, loading arm).
 *
 * AXES         Local to `group`, Z up. Footprint inside X/Y [-0.5, 0.5], ground at z = 0, top below 1.05.
 *              The host places and uniformly scales `group`; this module never writes its transform.
 * INTEGRATION  Add `group` to a lit scene (an environment map flatters the metals), call `tick` once per frame.
 *              No light is created: adding one would recompile every lit material of the host.
 * INPUTS       seconds   absolute elapsed time; non-finite values hold the previous instant.
 *              activity  0..1, share of the 28 s cycles that carry a sample, also rotor speed and glow. At 0 the
 *                        discharge and rotors stop at once, a started transfer is completed, then the bench parks.
 *              reduced   true shows one still, parked composition; leaving it resumes at the next cycle.
 * OWNERSHIP    All geometries, materials and instance buffers are created once and released by `dispose`, which
 *              detaches only this module's meshes. Host objects are never touched.
 * BUDGET       10 draw calls, 4 of them shadow casters (14 with one shadow-casting directional light).
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Sphere,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

export interface VacuumBench {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Ring = readonly [radius: number, height: number];
type Point = readonly [x: number, y: number, z: number];

const TAU = Math.PI * 2;
const UP = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const ORIGIN = new Matrix4();

// Plan layout. LOCK is the cryostat's loading port, CELL the quartz-covered discharge, PUMP the coolant circulator.
const HUB = { x: -0.25, y: 0.14 } as const;
const COLD = { x: 0.27, y: 0.29 } as const;
const LOCK = { x: 0.27, y: 0.02, top: 0.4 } as const;
const CELL = { x: 0.27, y: -0.3, glow: 0.371 } as const;
const PUMP = { x: -0.28, y: -0.3 } as const;
const ARM = { x: 0.02, y: -0.13, upper: 0.17, fore: 0.15 } as const;
const ROTORS = [
  { x: -0.345, y: -0.3, way: 1 },
  { x: -0.215, y: -0.3, way: -1 },
] as const;
const ROTOR_BLADES = 5;
const JAWS = 2;

// A sample's origin is its grip knob, GRIP above the deck it stands on. Only the lower ring of pockets is served.
const GRIP = 0.053;
const TRAY_TOP = 0.36;
const POCKETS = 8;
const POCKET_RADIUS = 0.17;
const STORES = [
  { count: 7, radius: 0.098, top: 0.548 },
  { count: 5, radius: 0.056, top: 0.716 },
] as const;
const SAMPLES = POCKETS + STORES[0].count + STORES[1].count;
const PICK_ANGLE = Math.atan2(ARM.y - HUB.y, ARM.x - HUB.x);
const PICK_X = HUB.x + Math.cos(PICK_ANGLE) * POCKET_RADIUS;
const PICK_Y = HUB.y + Math.sin(PICK_ANGLE) * POCKET_RADIUS;
const PICK = {
  z: TRAY_TOP + GRIP,
  bearing: Math.atan2(PICK_Y - ARM.y, PICK_X - ARM.x),
  reach: Math.hypot(PICK_X - ARM.x, PICK_Y - ARM.y),
};
const LOAD = {
  z: LOCK.top + GRIP,
  bearing: Math.atan2(LOCK.y - ARM.y, LOCK.x - ARM.x),
  reach: Math.hypot(LOCK.x - ARM.x, LOCK.y - ARM.y),
};
const TRAVEL_Z = 0.53;

// Choreography: flat [time, value, time, value, ...] keys in seconds. Every track starts and ends parked.
const CYCLE = 28;
/** 0 above the carousel, 1 above the lock, 0.5 parked between them. */
const REACH = [
  0,
  0.5,
  2.6,
  0.5,
  4.2,
  0,
  6.7,
  0,
  9.1,
  1,
  11.6,
  1,
  13,
  0.5,
  17,
  0.5,
  18.2,
  1,
  20.3,
  1,
  22.3,
  0,
  24.4,
  0,
  25.8,
  0.5,
  CYCLE,
  0.5,
];
/** 1 at travel height, 0 at the seat. */
const LIFT = [
  0,
  1,
  4.2,
  1,
  5.2,
  0,
  5.7,
  0,
  6.7,
  1,
  9.1,
  1,
  10.1,
  0,
  10.6,
  0,
  11.6,
  1,
  18.2,
  1,
  19,
  0,
  19.5,
  0,
  20.3,
  1,
  22.3,
  1,
  23.1,
  0,
  23.6,
  0,
  24.4,
  1,
  CYCLE,
  1,
];
/** 0 open, 1 closed on the knob. */
const CLAMP = [0, 0, 5.2, 0, 5.7, 1, 10.1, 1, 10.6, 0, 19, 0, 19.5, 1, 23.1, 1, 23.6, 0, CYCLE, 0];
/** 0 home, 1 with the chosen pocket presented to the arm. */
const INDEX = [0, 0, 0.6, 0, 3.6, 1, 24.6, 1, 27.4, 0, CYCLE, 0];
const EXPOSURE = [0, 0, 13.2, 0, 13.9, 1, 16.2, 1, 16.9, 0, CYCLE, 0];
/** Instants at which the sample changes hands. */
const HANDOVER = { taken: 5.7, seated: 10.1, retaken: 19.5, returned: 23.1 } as const;

const MAX_SECONDS = 1e12;
const ROTOR_SPEED = 2.4;
const SIMMER = 0.22;
const STILL_GLOW = 0.6;

/** Fixed grip points a host or a test may rely on, in local units. */
export const VACUUM_BENCH = Object.freeze({
  cycleSeconds: CYCLE,
  pick: Object.freeze([PICK_X, PICK_Y, PICK.z] as const),
  load: Object.freeze([LOCK.x, LOCK.y, LOAD.z] as const),
});

const OFF_WHITE = new Color('#d8d6cd');
const SATIN = new Color('#c6c8c5');
const STEEL = new Color('#b2b6b8');
const WORN = new Color('#8b8c8a');
const SLATE = new Color('#4a4e53');
const GRAPHITE = new Color('#2d3034');
const AMBER = new Color('#c8871c');
const SAMPLE_TINTS = ['#f2f0ea', '#cfdadd', '#e3d3b4', '#c3c8c0'] as const;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const lerp = (from: number, to: number, amount: number): number => from + (to - from) * amount;
const fraction = (value: number): number => value - Math.floor(value);
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 =>
  new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);

function mulberry(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Samples a key track with zero velocity and acceleration at every key. */
function follow(keys: readonly number[], time: number): number {
  for (let i = 2; i < keys.length; i += 2) {
    const end = keys[i] ?? 0;
    if (time >= end) continue;
    const start = keys[i - 2] ?? 0;
    const t = clamp01((time - start) / (end - start));
    return lerp(keys[i - 1] ?? 0, keys[i + 1] ?? 0, t * t * t * (t * (t * 6 - 15) + 10));
  }
  return keys[keys.length - 1] ?? 0;
}

/** Outward direction (radial, axial) of a profile segment; zero past either end. */
function lean(profile: readonly Ring[], segment: number): Ring {
  const a = profile[segment];
  const b = profile[segment + 1];
  if (!a || !b) return [0, 0];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
}

/**
 * Accumulates rigidly placed solids into one vertex-coloured geometry, hence one draw call. `grounded` darkens
 * surfaces close to the floor; leave it off for parts modelled about a joint.
 */
function casting(random: () => number, grounded = false) {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const point = new Vector3();
  const facing = new Vector3();

  const emit = (place: Matrix4, tint: Color, light: number): void => {
    point.applyMatrix4(place);
    facing.transformDirection(place);
    const shade = grounded ? light * (0.78 + 0.22 * clamp01(point.z / 0.16)) : light;
    positions.push(point.x, point.y, point.z);
    normals.push(facing.x, facing.y, facing.z);
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
  };

  /** Bakes a stock geometry and releases it. */
  const add = (source: BufferGeometry, tint: Color, place: Matrix4 = ORIGIN): void => {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const order = source.getIndex();
    const base = positions.length / 3;
    const light = 0.94 + random() * 0.1;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      facing.fromBufferAttribute(normal, i);
      emit(place, tint, light);
    }
    const count = order ? order.count : position.count;
    for (let i = 0; i < count; i++) indices.push(base + (order ? order.getX(i) : i));
    source.dispose();
  };

  /** Revolves a profile about local Z. Rising profiles face outwards; edges stay crisp unless `soft`. */
  const turn = (
    profile: readonly Ring[],
    sides: number,
    tint: Color,
    place: Matrix4 = ORIGIN,
    soft = false,
  ): void => {
    const light = 0.94 + random() * 0.1;
    for (let s = 0; s + 1 < profile.length; s++) {
      const a = profile[s];
      const b = profile[s + 1];
      if (!a || !b) continue;
      const own = lean(profile, s);
      const ends: readonly (readonly [Ring, Ring])[] = [
        [a, soft ? lean(profile, s - 1) : own],
        [b, soft ? lean(profile, s + 1) : own],
      ];
      const base = positions.length / 3;
      for (let i = 0; i <= sides; i++) {
        const cos = Math.cos((i / sides) * TAU);
        const sin = Math.sin((i / sides) * TAU);
        for (const [ring, next] of ends) {
          point.set(ring[0] * cos, ring[0] * sin, ring[1]);
          facing.set((own[0] + next[0]) * cos, (own[0] + next[0]) * sin, own[1] + next[1]);
          emit(place, tint, light);
        }
        if (i === sides) continue;
        const v = base + i * 2;
        // Where a profile meets the axis one of the two triangles collapses, so it is skipped.
        if (a[0] > 1e-6) indices.push(v, v + 2, v + 1);
        if (b[0] > 1e-6) indices.push(v + 1, v + 2, v + 3);
      }
    }
  };

  const build = (): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return geometry;
  };
  return { add, turn, build };
}

/** Chamfered cylinder profile. `closed` adds the underside, for parts seen off the ground. */
function drum(radius: number, bottom: number, top: number, closed = false): Ring[] {
  const c = Math.min(0.006, (top - bottom) * 0.25, radius * 0.25);
  const foot: Ring[] = closed
    ? [
        [0, bottom],
        [radius - c, bottom],
        [radius, bottom + c],
      ]
    : [[radius, bottom]];
  return [...foot, [radius, top - c], [radius - c, top], [0, top]];
}

const band = (radius: number, bottom: number, top: number): Ring[] => [
  [radius - 0.003, bottom],
  [radius, bottom + 0.002],
  [radius, top - 0.002],
  [radius - 0.003, top],
];

/** Chamfered box centred on X/Y and standing on z = 0. */
function block(width: number, depth: number, height: number, bevel: number): BufferGeometry {
  const x = width / 2 - bevel;
  const y = depth / 2 - bevel;
  const c = Math.min(x, y) * 0.2;
  const outline = new Shape([
    new Vector2(c - x, -y),
    new Vector2(x - c, -y),
    new Vector2(x, c - y),
    new Vector2(x, y - c),
    new Vector2(x - c, y),
    new Vector2(c - x, y),
    new Vector2(-x, y - c),
    new Vector2(-x, c - y),
  ]);
  const options = {
    depth: height - bevel * 2,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  };
  return new ExtrudeGeometry(outline, options).translate(0, 0, bevel);
}

const pipe = (points: readonly Point[], segments: number, radius: number, sides: number): BufferGeometry =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2]))),
    segments,
    radius,
    sides,
  );

function around(
  count: number,
  radius: number,
  phase: number,
  visit: (x: number, y: number, angle: number) => void,
): void {
  for (let i = 0; i < count; i++) {
    const angle = phase + (i / count) * TAU;
    visit(Math.cos(angle) * radius, Math.sin(angle) * radius, angle);
  }
}

const CUP: readonly Ring[] = [
  [0.022, 0],
  [0.022, 0.012],
  [0.018, 0.012],
  [0.018, 0.001],
  [0, 0.001],
];
const HUB_AXIS = at(HUB.x, HUB.y, 0);
const COLD_AXIS = at(COLD.x, COLD.y, 0);
const CELL_AXIS = at(CELL.x, CELL.y, 0);
const ARM_AXIS = at(ARM.x, ARM.y, 0);
/** Horizontal joint between cryostat and lock; its local Z runs towards -Y. */
const DOCK_AXIS = at(COLD.x, 0.155, 0.31, Math.PI / 2);
/** Two instrument ports on the cryostat; their local Z runs towards -X. */
const PORTS = [0.44, 0.56].map((z) => at(COLD.x - 0.145, COLD.y, z, 0, -Math.PI / 2));

function castShell(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random, true);
  turn(
    [
      [0.17, 0.05],
      [0.17, 0.09],
      [0.155, 0.105],
      [0.155, 0.27],
      [0.12, 0.3],
      [0.04, 0.306],
    ],
    32,
    OFF_WHITE,
    HUB_AXIS,
  );
  turn(band(0.1725, 0.066, 0.076), 32, AMBER, HUB_AXIS);
  turn(
    [
      [0.128, 0.04],
      [0.15, 0.06],
      [0.15, 0.3],
      [0.144, 0.306],
      [0.144, 0.318],
      [0.15, 0.324],
      [0.15, 0.62],
      [0.144, 0.626],
      [0.144, 0.638],
      [0.15, 0.644],
      [0.15, 0.7],
      [0.138, 0.735],
      [0.11, 0.765],
      [0.05, 0.782],
    ],
    32,
    OFF_WHITE,
    COLD_AXIS,
  );
  turn(drum(0.042, 0.865, 0.945), 20, OFF_WHITE, COLD_AXIS);
  add(block(0.115, 0.1, 0.204, 0.006), OFF_WHITE, at(LOCK.x, LOCK.y, 0.19));
  turn(
    [
      [0.105, 0.04],
      [0.105, 0.23],
      [0.098, 0.24],
      [0.098, 0.27],
      [0.09, 0.28],
    ],
    28,
    OFF_WHITE,
    CELL_AXIS,
  );
  turn(band(0.1075, 0.052, 0.062), 28, AMBER, CELL_AXIS);
  add(block(0.28, 0.22, 0.22, 0.008), OFF_WHITE, at(PUMP.x, PUMP.y, 0.04));
  add(block(0.24, 0.004, 0.006, 0.001), AMBER, at(PUMP.x, PUMP.y - 0.1105, 0.225));
  turn(drum(0.03, 0.735, 0.76), 16, OFF_WHITE, ARM_AXIS);
  turn(drum(0.043, 0.046, 0.056), 20, AMBER, DOCK_AXIS);
  return build();
}

function castGraphite(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random, true);
  turn(drum(0.205, 0, 0.052), 32, GRAPHITE, HUB_AXIS);
  turn(drum(0.145, 0, 0.045), 32, GRAPHITE, COLD_AXIS);
  turn(drum(0.12, 0, 0.042), 28, GRAPHITE, CELL_AXIS);
  turn(drum(0.1, 0.27, 0.3), 28, GRAPHITE, CELL_AXIS);
  turn(drum(0.055, 0, 0.042), 20, GRAPHITE, ARM_AXIS);
  add(block(0.008, 0.01, 0.66, 0.001), GRAPHITE, at(ARM.x + 0.02, ARM.y, 0.05));
  add(block(0.3, 0.24, 0.042, 0.004), GRAPHITE, at(PUMP.x, PUMP.y, 0));
  add(block(0.08, 0.08, 0.2, 0.004), GRAPHITE, at(LOCK.x, LOCK.y, 0));
  add(block(0.3, 0.03, 0.02, 0.003), SLATE, at(0, 0.22, 0));
  add(block(0.32, 0.03, 0.02, 0.003), SLATE, at(0.01, -0.395, 0));
  around(8, 0.158, 0, (x, y, angle) =>
    add(block(0.01, 0.006, 0.11, 0.001), GRAPHITE, at(HUB.x + x, HUB.y + y, 0.13, 0, 0, angle)),
  );
  for (let i = 0; i < 6; i++)
    add(block(0.014, 0.008, 0.11, 0.0015), GRAPHITE, at(PUMP.x + (i - 2.5) * 0.036, PUMP.y - 0.111, 0.09));
  for (const rotor of ROTORS)
    turn(
      [
        [0.05, 0],
        [0, 0],
      ],
      20,
      GRAPHITE,
      at(rotor.x, rotor.y, 0.262),
    );
  turn(drum(0.058, 0.028, 0.046, true), 24, SLATE, DOCK_AXIS);
  for (const port of PORTS) turn(drum(0.017, 0, 0.034), 12, GRAPHITE, port);
  return build();
}

function castSteel(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random, true);
  turn(drum(0.05, 0.3, 0.325), 24, WORN, HUB_AXIS);
  turn(drum(0.02, 0.04, 0.74), 16, STEEL, ARM_AXIS);
  // Cryostat: groove bands, bolted neck, relief stem and handwheel, side ports, docking joint.
  for (const z of [0.306, 0.626]) turn(band(0.147, z, z + 0.012), 32, STEEL, COLD_AXIS);
  turn(drum(0.05, 0.775, 0.85), 20, WORN, COLD_AXIS);
  turn(drum(0.072, 0.845, 0.865, true), 24, STEEL, COLD_AXIS);
  around(8, 0.06, 0.2, (x, y) => turn(drum(0.006, 0, 0.007), 6, WORN, at(COLD.x + x, COLD.y + y, 0.865)));
  turn(drum(0.012, 0.94, 1.02), 10, STEEL, COLD_AXIS);
  add(new TorusGeometry(0.022, 0.003, 4, 16), WORN, at(COLD.x, COLD.y, 1));
  for (const port of PORTS) turn(drum(0.024, 0, 0.03), 14, STEEL, port);
  turn(drum(0.036, 0, 0.09), 16, STEEL, DOCK_AXIS);
  around(6, 0.0505, 0, (x, y) =>
    turn(drum(0.004, 0, 0.005), 6, STEEL, DOCK_AXIS.clone().multiply(at(x, y, 0.046))),
  );
  // Lock: seat plate, open cup, and the bellows that joins it to the discharge cell.
  turn(drum(0.042, 0.388, LOCK.top), 20, WORN, at(LOCK.x, LOCK.y, 0));
  turn(CUP, 12, STEEL, at(LOCK.x, LOCK.y, LOCK.top));
  const bellows: Ring[] = [[0.02, 0]];
  for (let i = 0; i < 6; i++) bellows.push([0.02, 0.02 + i * 0.0233], [0.027, 0.02 + (i + 0.5) * 0.0233]);
  bellows.push([0.02, 0.16], [0.02, 0.18]);
  turn(bellows, 12, STEEL, at(LOCK.x, LOCK.y - 0.045, 0.25, Math.PI / 2), true);
  // Discharge cell: dome collar, cage, facing electrodes and the two trap coils on their rods.
  turn(
    [
      [0.094, 0.298],
      [0.094, 0.31],
      [0.082, 0.314],
      [0.082, 0.3],
    ],
    28,
    STEEL,
    CELL_AXIS,
  );
  around(3, 0.09, 0.5, (x, y, angle) => {
    turn(drum(0.003, 0.3, 0.48), 6, STEEL, at(CELL.x + x, CELL.y + y, 0));
    add(
      block(0.066, 0.006, 0.006, 0.001),
      STEEL,
      at(CELL.x + x * 0.65, CELL.y + y * 0.65, 0.475, 0, 0, angle),
    );
  });
  add(new TorusGeometry(0.09, 0.004, 4, 24), STEEL, at(CELL.x, CELL.y, 0.48));
  turn(drum(0.028, 0.458, 0.484, true), 16, WORN, CELL_AXIS);
  turn(
    [
      [0, 0.398],
      [0.006, 0.404],
      [0.006, 0.46],
    ],
    8,
    STEEL,
    CELL_AXIS,
  );
  turn(
    [
      [0.02, 0.3],
      [0.018, 0.312],
      [0.006, 0.325],
      [0.006, 0.338],
      [0, 0.344],
    ],
    10,
    STEEL,
    CELL_AXIS,
  );
  for (const z of [0.335, 0.405]) add(new TorusGeometry(0.04, 0.004, 4, 18), WORN, at(CELL.x, CELL.y, z));
  around(2, 0.04, 0.5, (x, y) => turn(drum(0.0025, 0.3, 0.405), 6, STEEL, at(CELL.x + x, CELL.y + y, 0)));
  for (const rotor of ROTORS) {
    turn(
      [
        [0.056, 0],
        [0.056, 0.026],
        [0.049, 0.026],
        [0.049, 0.002],
      ],
      20,
      STEEL,
      at(rotor.x, rotor.y, 0.258),
    );
    turn(drum(0.009, 0.262, 0.284), 10, WORN, at(rotor.x, rotor.y, 0));
  }
  // Cooling loops: two clamped risers over the cryostat, a coil round the cell, two supply/return pairs.
  const riser: readonly Ring[] = [
    [0.035, 0.9],
    [0.09, 0.955],
    [0.155, 0.9],
    [0.172, 0.78],
    [0.172, 0.3],
    [0.155, 0.08],
  ];
  for (const angle of [0.26, 1.45]) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    add(
      pipe(
        riser.map(([r, z]): Point => [COLD.x + r * cos, COLD.y + r * sin, z]),
        30,
        0.007,
        6,
      ),
      STEEL,
    );
    for (const z of [0.36, 0.58])
      add(
        block(0.04, 0.022, 0.014, 0.002),
        WORN,
        at(COLD.x + 0.162 * cos, COLD.y + 0.162 * sin, z, 0, 0, angle),
      );
  }
  const coil = Array.from({ length: 31 }, (_, i): Point => {
    const angle = Math.PI + (i / 30) * 2.5 * TAU;
    return [CELL.x + 0.113 * Math.cos(angle), CELL.y + 0.113 * Math.sin(angle), 0.09 + i * 0.004];
  });
  add(pipe(coil, 44, 0.006, 5), STEEL);
  const cellFeed: readonly Point[] = [
    [-0.15, -0.36, 0.13],
    [-0.09, -0.36, 0.1],
    [-0.03, -0.355, 0.035],
    [0.08, -0.34, 0.035],
    [0.14, -0.325, 0.085],
    [0.18, -0.315, 0.12],
  ];
  const coldFeed: readonly Point[] = [
    [-0.15, -0.24, 0.13],
    [-0.1, -0.235, 0.09],
    [-0.04, -0.225, 0.03],
    [0.08, -0.215, 0.03],
    [0.135, -0.15, 0.03],
    [0.145, 0.02, 0.03],
    [0.15, 0.12, 0.04],
    [0.175, 0.19, 0.1],
  ];
  for (const [shift, tint] of [
    [0, STEEL],
    [1, WORN],
  ] as const) {
    add(pipe(cellFeed, 22, 0.007, 5), tint, at(0, shift * 0.035, 0));
    add(pipe(coldFeed, 22, 0.007, 5), tint, at(shift * -0.022, shift * 0.022, 0));
  }
  return build();
}

/** Turns about its own Z axis, which stands at HUB. Heights are measured from the ground. */
function castCarousel(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random);
  const between = PICK_ANGLE + Math.PI / POCKETS;
  turn(drum(0.022, 0.32, 0.85), 16, STEEL);
  turn(drum(0.045, 0.322, 0.345), 20, SLATE);
  turn(drum(0.2, 0.338, TRAY_TOP, true), 36, SATIN);
  around(POCKETS, POCKET_RADIUS, PICK_ANGLE, (x, y) => turn(CUP, 12, WORN, at(x, y, TRAY_TOP)));
  around(POCKETS, 0.165, between, (x, y) => turn(drum(0.005, 0, 0.005), 6, STEEL, at(x, y, TRAY_TOP)));
  around(1, 0.187, between, (x, y, angle) =>
    add(block(0.01, 0.026, 0.003, 0.0008), AMBER, at(x, y, TRAY_TOP, 0, 0, angle)),
  );
  for (const { count, radius, top } of STORES) {
    const length = radius - 0.008;
    turn(drum(radius + 0.027, top - 0.017, top, true), 26, SATIN);
    around(count, radius, 0, (x, y) => turn(CUP.slice(0, 3), 12, WORN, at(x, y, top)));
    around(3, 0.02 + length / 2, 0.4, (x, y, angle) =>
      add(block(length, 0.006, 0.03, 0.001), SLATE, at(x, y, top - 0.046, 0, 0, angle)),
    );
  }
  turn(drum(0.032, 0.84, 0.87), 16, SATIN);
  turn(drum(0.008, 0.87, 0.93), 8, STEEL);
  return build();
}

/** Rotationally symmetric, so its heading never matters while it changes hands. */
function castSample(random: () => number): BufferGeometry {
  const { turn, build } = casting(random);
  turn(
    [
      [0.016, -0.052],
      [0.016, -0.036],
      [0.0135, -0.036],
    ],
    10,
    STEEL,
  );
  turn(
    [
      [0.0135, -0.036],
      [0.0135, -0.02],
    ],
    10,
    SLATE,
  );
  turn(
    [
      [0.016, -0.02],
      [0.016, -0.013],
      [0.011, -0.008],
      [0.0055, -0.008],
      [0.0055, 0.007],
      [0, 0.008],
    ],
    10,
    OFF_WHITE,
  );
  return build();
}

/** Origin on the shoulder axis at grip height, +X towards the elbow. */
function castUpperArm(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random);
  turn(drum(0.036, 0.065, 0.148, true), 20, OFF_WHITE);
  turn(band(0.0385, 0.132, 0.14), 20, AMBER);
  add(block(ARM.upper, 0.036, 0.026, 0.004), OFF_WHITE, at(ARM.upper / 2, 0, 0.095));
  add(block(0.09, 0.014, 0.004, 0.001), SLATE, at(ARM.upper * 0.54, 0, 0.1195));
  turn(drum(0.026, 0.085, 0.127, true), 16, OFF_WHITE, at(ARM.upper, 0, 0));
  turn(drum(0.017, 0.127, 0.14), 12, SLATE, at(ARM.upper, 0, 0));
  return build();
}

/** Origin on the elbow axis at grip height, +X towards the gripper. */
function castForearm(random: () => number): BufferGeometry {
  const { add, turn, build } = casting(random);
  turn(drum(0.022, 0.058, 0.088, true), 16, SLATE);
  add(block(ARM.fore, 0.026, 0.02, 0.003), OFF_WHITE, at(ARM.fore / 2, 0, 0.066));
  turn(drum(0.018, 0.052, 0.092, true), 12, OFF_WHITE, at(ARM.fore, 0, 0));
  turn(drum(0.008, 0.04, 0.055), 8, SATIN, at(ARM.fore, 0, 0));
  add(block(0.02, 0.038, 0.012, 0.002), SLATE, at(ARM.fore, 0, 0.032));
  add(
    pipe(
      [
        [0.01, 0.014, 0.075],
        [0.05, 0.017, 0.08],
        [0.1, 0.017, 0.08],
        [0.145, 0.01, 0.078],
      ],
      12,
      0.003,
      5,
    ),
    GRAPHITE,
  );
  return build();
}

/** Bell with real wall thickness, so a single front-face pass shows both the near and the far wall. */
function castQuartz(random: () => number): BufferGeometry {
  const { turn, build } = casting(random);
  turn(
    [
      [0.08, 0.305],
      [0.08, 0.4],
      [0.076, 0.425],
      [0.064, 0.447],
      [0.045, 0.46],
      [0.022, 0.466],
      [0.022, 0.461],
      [0.043, 0.455],
      [0.06, 0.443],
      [0.071, 0.423],
      [0.075, 0.399],
      [0.075, 0.305],
      [0.08, 0.305],
    ],
    24,
    OFF_WHITE,
    at(0, 0, -CELL.glow),
    true,
  );
  return build();
}

/** Nested spindles, outermost first so that the pale core blends last. */
function castDischarge(random: () => number): BufferGeometry {
  const { turn, build } = casting(random);
  for (const [radius, half, tint] of [
    [0.018, 0.022, '#b9b6ea'],
    [0.012, 0.023, '#d6d5f6'],
    [0.006, 0.024, '#f6f6ff'],
  ] as const) {
    const swell = (i: number): number =>
      i === 0 || i === 6 ? 0 : radius * Math.sin((i / 6) * Math.PI) ** 1.5;
    turn(
      Array.from({ length: 7 }, (_, i): Ring => [swell(i), half * (i / 3 - 1)]),
      12,
      new Color(tint),
    );
  }
  return build();
}

export function createVacuumBench(seed: number): VacuumBench {
  const random = mulberry(seed);
  const dutyOffset = random();
  const pickOffset = random();
  const flickerPhase = random() * TAU;

  // Instanced and plain meshes never share a material: three would re-resolve its program on every switch.
  const metal = (metalness: number, roughness: number): Material =>
    new MeshStandardMaterial({ vertexColors: true, metalness, roughness });
  const shellMaterial = metal(0.38, 0.4);
  const steelMaterial = metal(0.92, 0.34);
  const dischargeMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const quartzMaterial = new MeshPhysicalMaterial({
    color: '#dfe8ea',
    roughness: 0.06,
    ior: 1.46,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });

  const group = new Group();
  group.name = 'vacuum-bench';
  const owned: { mesh: Mesh; material: Material }[] = [];
  const own = <T extends Mesh>(
    mesh: T,
    material: Material,
    name: string,
    casts = false,
    parent: Group | Mesh = group,
  ): T => {
    mesh.name = `vacuum-bench/${name}`;
    mesh.castShadow = casts;
    mesh.receiveShadow = !material.transparent;
    parent.add(mesh);
    owned.push({ mesh, material });
    return mesh;
  };
  const solid = (geometry: BufferGeometry, material: Material, name: string, casts = false): Mesh =>
    own(new Mesh(geometry, material), material, name, casts);
  /** Instances move, so a cached culling bound would go stale: culling is off for these two small meshes. */
  const crowd = (
    geometry: BufferGeometry,
    material: Material,
    name: string,
    count: number,
    parent: Group | Mesh,
  ): InstancedMesh => {
    const mesh = own(new InstancedMesh(geometry, material, count), material, name, false, parent);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  };

  solid(castShell(random), shellMaterial, 'shell', true);
  solid(castSteel(random), steelMaterial, 'steel');
  solid(castGraphite(random), metal(0.45, 0.66), 'graphite');
  const carousel = solid(castCarousel(random), steelMaterial, 'carousel', true);
  const upperArm = solid(castUpperArm(random), shellMaterial, 'upper-arm', true);
  const forearm = solid(castForearm(random), shellMaterial, 'forearm', true);
  carousel.position.set(HUB.x, HUB.y, 0);
  // Samples ride in the carousel's frame. Gripper jaws (instances 0 and 1) and rotor blades share one bevelled bar.
  const samples = crowd(castSample(random), metal(0.6, 0.32), 'samples', SAMPLES, carousel);
  const bar = casting(random);
  bar.add(block(0.012, 0.005, 0.04, 0.001), STEEL, at(0, 0, -0.02));
  const blades = crowd(
    bar.build(),
    metal(0.85, 0.42),
    'blades',
    JAWS + ROTORS.length * ROTOR_BLADES,
    group,
  );
  // An equal sort depth leaves creation order to decide: the discharge is drawn before the quartz around it.
  const discharge = solid(castDischarge(random), dischargeMaterial, 'discharge');
  const quartz = solid(castQuartz(random), quartzMaterial, 'quartz');
  for (const mesh of [discharge, quartz]) {
    mesh.position.set(CELL.x, CELL.y, CELL.glow);
    mesh.geometry.boundingSphere = new Sphere(new Vector3(), 0.11);
  }

  // Scratch objects, reused by every tick.
  const matrix = new Matrix4();
  const position = new Vector3();
  const heading = new Quaternion();
  const bladeScale = new Vector3(1.3, 0.4, 1);
  const bladePitch = new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 1.13));

  for (let i = 0; i < SAMPLES; i++) {
    samples.setColorAt(
      i,
      new Color(SAMPLE_TINTS[Math.floor(random() * SAMPLE_TINTS.length)] ?? '#ffffff'),
    );
  }
  let slot = POCKETS;
  for (const { count, radius, top } of STORES) {
    around(count, radius, 0, (x, y) =>
      samples.setMatrixAt(slot++, matrix.makeTranslation(x, y, top + GRIP)),
    );
  }

  let now = 0;
  let spin = 0;
  let latchedCycle = -1;
  let running = false;
  let settled = true;
  let disposed = false;

  /** Writes arm, carousel and served samples for an instant of a cycle; beat 0 is the parked pose. */
  function poseMechanism(cycle: number, beat: number): void {
    const reach = follow(REACH, beat);
    const bearing = lerp(PICK.bearing, LOAD.bearing, reach);
    const extension = lerp(PICK.reach, LOAD.reach, reach);
    const x = ARM.x + Math.cos(bearing) * extension;
    const y = ARM.y + Math.sin(bearing) * extension;
    const z = lerp(lerp(PICK.z, LOAD.z, reach), TRAVEL_Z, follow(LIFT, beat));

    // Two-link inverse kinematics, always with the same elbow side.
    const bend = (ARM.upper ** 2 + extension ** 2 - ARM.fore ** 2) / (2 * ARM.upper * extension);
    const shoulder = bearing - Math.acos(Math.min(1, Math.max(-1, bend)));
    const elbowX = ARM.x + Math.cos(shoulder) * ARM.upper;
    const elbowY = ARM.y + Math.sin(shoulder) * ARM.upper;
    const wrist = Math.atan2(y - elbowY, x - elbowX);
    upperArm.position.set(ARM.x, ARM.y, z);
    upperArm.rotation.z = shoulder;
    forearm.position.set(elbowX, elbowY, z);
    forearm.rotation.z = wrist;

    const opening = lerp(0.014, 0.008, follow(CLAMP, beat));
    heading.setFromAxisAngle(UP, wrist);
    for (let jaw = 0; jaw < JAWS; jaw++) {
      const side = jaw === 0 ? opening : -opening;
      position.set(x - Math.sin(wrist) * side, y + Math.cos(wrist) * side, z + 0.014);
      blades.setMatrixAt(jaw, matrix.compose(position, heading, ONE));
    }
    blades.instanceMatrix.needsUpdate = true;

    // Any pocket but the one already at the arm, presented by the shorter way round.
    const pick = 1 + Math.floor(fraction(pickOffset + cycle * 0.7548776662466927) * (POCKETS - 1));
    const angle = follow(INDEX, beat) * (pick > POCKETS / 2 ? POCKETS - pick : -pick) * (TAU / POCKETS);
    carousel.rotation.z = angle;

    const seated = beat >= HANDOVER.seated && beat < HANDOVER.retaken;
    const away = beat >= HANDOVER.taken && beat < HANDOVER.returned;
    for (let i = 0; i < POCKETS; i++) {
      if (i === pick && away) {
        const dx = (seated ? LOCK.x : x) - HUB.x;
        const dy = (seated ? LOCK.y : y) - HUB.y;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        matrix.makeTranslation(dx * cos + dy * sin, dy * cos - dx * sin, seated ? LOAD.z : z);
      } else {
        const pocket = PICK_ANGLE + (i / POCKETS) * TAU;
        matrix.makeTranslation(Math.cos(pocket) * POCKET_RADIUS, Math.sin(pocket) * POCKET_RADIUS, PICK.z);
      }
      samples.setMatrixAt(i, matrix);
    }
    samples.instanceMatrix.needsUpdate = true;
  }

  function poseRotors(): void {
    let instance = JAWS;
    for (const rotor of ROTORS) {
      for (let i = 0; i < ROTOR_BLADES; i++) {
        const angle = spin * rotor.way + (i / ROTOR_BLADES) * TAU;
        position.set(rotor.x + Math.cos(angle) * 0.026, rotor.y + Math.sin(angle) * 0.026, 0.274);
        heading.setFromAxisAngle(UP, angle).multiply(bladePitch);
        blades.setMatrixAt(instance++, matrix.compose(position, heading, bladeScale));
      }
    }
    blades.instanceMatrix.needsUpdate = true;
  }

  function poseDischarge(glow: number): void {
    discharge.visible = glow > 0.001;
    dischargeMaterial.opacity = glow * 0.6;
    discharge.scale.set(0.75 + glow * 0.25, 0.75 + glow * 0.25, 0.9 + glow * 0.1);
  }

  poseMechanism(0, 0);
  poseRotors();
  poseDischarge(0);

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const previous = now;
      if (Number.isFinite(seconds)) now = Math.min(MAX_SECONDS, Math.max(0, seconds));
      const level = Number.isFinite(activity) ? clamp01(activity) : 0;

      // Whether a cycle runs is decided once, at its first tick. The golden-ratio sequence spreads the working
      // cycles evenly and makes their share equal to `activity`.
      const cycle = Math.floor(now / CYCLE);
      if (reduced) running = false;
      else if (cycle !== latchedCycle) running = fraction(dutyOffset + cycle * 0.6180339887498949) < level;
      latchedCycle = cycle;
      const beat = running ? now - cycle * CYCLE : 0;
      if (running || !settled) poseMechanism(cycle, beat);
      settled = !running;

      if (!reduced && level > 0 && now !== previous) {
        spin = (spin + (now - previous) * ROTOR_SPEED * level) % TAU;
        poseRotors();
      }

      // Shimmer stays within 5 % and below 1.3 Hz, far from any flashing threshold.
      const shimmer = 1 + 0.03 * Math.sin(now * 5.1 + flickerPhase) + 0.02 * Math.sin(now * 7.9);
      const burn = reduced ? STILL_GLOW : (SIMMER + (1 - SIMMER) * follow(EXPOSURE, beat)) * shimmer;
      poseDischarge(Math.min(1, Math.sqrt(level) * burn));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      samples.dispose();
      blades.dispose();
      for (const { mesh } of owned) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      for (const material of new Set(owned.map((entry) => entry.material))) material.dispose();
    },
  };
}
