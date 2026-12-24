/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Cooling intake: an animated annex for a terraforming atmospheric plant.
 *
 * LOCAL AXES   +Z is up, ground is z = 0. The model stays within x, y [-0.5, 0.5] and z [0, 1.05]. Valves and
 *              bellows face -Y, louvers face +X: a camera towards (+X, -Y, +Z) sees every mechanism.
 * INTEGRATION  Add `group` to a parent, then place the parent or the group. Lights, shadows, tone mapping and the
 *              environment map belong to the host. Provide an environment map: bare steel looks dark without one.
 * STATUS       seconds   absolute elapsed time, any step size; going back rewinds, non-finite holds the clock.
 *              activity  0 parked .. 1 full load, clamped, ramped over `seconds`; non-finite parks.
 *              reduced   one still pose depending on activity only: valves, louvers, light and mist density
 *                        still show the load, and nothing moves over time.
 * OWNERSHIP    All geometries, materials and instance buffers are created once here and released by dispose(),
 *              which also removes the module's meshes from `group`. Host parents and children are left alone.
 */
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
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

export interface CoolingIntake {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Random = () => number;
type Point = readonly [x: number, y: number, z: number];
type Profile = readonly (readonly [radius: number, z: number])[];
interface Tint {
  readonly color: Color;
  readonly variation: number;
}

const TAU = Math.PI * 2;
/** Drum axis. */
const CX = -0.1;
const CY = 0.1;
const ROUND = 48;
const BLADES = 11;
/** Radians per second at full load: fewer than three blades per second pass a fixed point. */
const ROTOR_SPEED = 1.6;
/** Seconds per process cycle at full load, and the phase shown under reduced motion. */
const CYCLE = 7.2;
const REST_PHASE = CYCLE * 0.3;
/** Change of load per second. */
const RAMP_RATE = 0.6;
const MAX_SECONDS = 1e13;
const VALVE_X = [-0.23, -0.05, 0.13] as const;
const VALVE_Y = -0.37;
const HEADER_Z = 0.112;
const BELLOWS_X = -0.405;
const BELLOWS_Y = [-0.385, -0.215] as const;
const BELLOWS_Z = 0.15;
const LOUVER_Y = [-0.2505, 0.0505] as const;
const LOUVER_ROWS = 8;
const MIST_STRANDS = 3;
const MIST_STEPS = 40;
const MIST_SIDES = 8;

const OFF_WHITE: Tint = { color: new Color(0xd9d8d0), variation: 0.05 };
const AMBER: Tint = { color: new Color(0xd98a1f), variation: 0.04 };
const STEEL: Tint = { color: new Color(0xa2a7aa), variation: 0.16 };
const WORN: Tint = { color: new Color(0x7f7d78), variation: 0.22 };
const GRAPHITE: Tint = { color: new Color(0x2d3034), variation: 0.15 };

/** Mulberry32, mixing integer and fractional parts so that 0.2 and 0.7 are distinct seeds. */
function createRandom(seed: number): Random {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.trunc(safe);
  let state = (whole ^ Math.trunc((safe - whole) * 0x100000000)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
}

/** Merges parts sharing a material, baking per-part tone and ground grime into vertex colours. */
class Batch {
  private readonly data = { position: [] as number[], normal: [] as number[], color: [] as number[] };
  private readonly indices: number[] = [];
  private readonly random: Random;
  private readonly grime: number;

  constructor(random: Random, grime = 0) {
    this.random = random;
    this.grime = grime;
  }

  /** Consumes `part`: it is transformed in place, copied, then released. */
  add(part: BufferGeometry, tint: Tint, placement?: Matrix4, tone = this.tone(tint)): this {
    if (placement) part.applyMatrix4(placement);
    const position = part.getAttribute('position');
    const normal = part.getAttribute('normal');
    const base = this.data.position.length / 3;
    const v = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i);
      const shade = tone * (1 - this.grime * Math.max(0, 1 - v.z / 0.35));
      this.data.position.push(v.x, v.y, v.z);
      this.data.color.push(tint.color.r * shade, tint.color.g * shade, tint.color.b * shade);
      v.fromBufferAttribute(normal, i).normalize();
      this.data.normal.push(v.x, v.y, v.z);
    }
    const index = part.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) this.indices.push(base + (index ? index.getX(i) : i));
    part.dispose();
    return this;
  }

  /** Solid of revolution about Z; outer walls are listed upwards. Edges are crisp unless `smooth`. */
  turn(profile: Profile, segments: number, tint: Tint, smooth = false, x = CX, y = CY): this {
    const tone = this.tone(tint);
    const points = profile.map(([radius, z]) => new Vector2(radius, z));
    const strips = smooth ? [points] : points.slice(1).map((_, i) => points.slice(i, i + 2));
    for (const strip of strips) {
      this.add(new LatheGeometry(strip, segments).rotateX(Math.PI / 2), tint, at(x, y, 0), tone);
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry().setIndex(this.indices);
    for (const [name, values] of Object.entries(this.data)) {
      geometry.setAttribute(name, new Float32BufferAttribute(values, 3));
    }
    return geometry;
  }

  private tone(tint: Tint): number {
    return 1 + (this.random() - 0.5) * tint.variation;
  }
}

const at = (x: number, y: number, z: number, turn = 0): Matrix4 =>
  new Matrix4().makeRotationZ(turn).setPosition(x, y, z);

/** Step `i` of `count` around the drum: local +X points away from its axis. */
function around(i: number, count: number, radius: number, z: number): Matrix4 {
  const angle = (i / count) * TAU;
  return at(CX + radius * Math.cos(angle), CY + radius * Math.sin(angle), z, angle);
}

const box = (w: number, d: number, h: number): BufferGeometry => new BoxGeometry(w, d, h);

/** Centred box with real chamfers, so that edges catch the light. */
function block(w: number, d: number, h: number): BufferGeometry {
  const bevel = Math.min(0.005, Math.min(w, d, h) * 0.3);
  const [x, y] = [w / 2 - bevel, d / 2 - bevel];
  const outline = new Shape([
    new Vector2(-x, -y),
    new Vector2(x, -y),
    new Vector2(x, y),
    new Vector2(-x, y),
  ]);
  const options = {
    depth: h - bevel * 2,
    steps: 1,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  };
  return new ExtrudeGeometry(outline, options).translate(0, 0, bevel - h / 2);
}

const cylinder = (radius: number, height: number, sides: number, open = false): BufferGeometry =>
  new CylinderGeometry(radius, radius, height, sides, 1, open).rotateX(Math.PI / 2);

function rod(from: Point, to: Point, radius: number, sides: number, open = true): BufferGeometry {
  const start = new Vector3(...from);
  const axis = new Vector3(...to).sub(start);
  const middle = start.addScaledVector(axis, 0.5);
  const geometry = cylinder(radius, axis.length(), sides, open);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), axis.normalize()));
  return geometry.translate(middle.x, middle.y, middle.z);
}

function pipe(points: readonly Point[], steps: number, radius: number, sides: number): BufferGeometry {
  return new TubeGeometry(
    new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
    steps,
    radius,
    sides,
    false,
  );
}

function buildHousing(random: Random): BufferGeometry {
  const paint = new Batch(random, 0.28);
  const wall: Profile = [
    [0.225, 0.35],
    [0.296, 0.35],
    [0.306, 0.36],
    [0.306, 0.395],
    [0.296, 0.405],
    [0.296, 0.64],
  ];
  const bell: Profile = [
    [0.296, 0.64],
    [0.3, 0.68],
    [0.314, 0.73],
    [0.334, 0.78],
    [0.352, 0.815],
  ];
  const lip: Profile = [
    [0.352, 0.815],
    [0.368, 0.822],
    [0.368, 0.852],
    [0.36, 0.862],
    [0.338, 0.862],
  ];
  const throat: Profile = [
    [0.338, 0.862],
    [0.3, 0.838],
    [0.276, 0.8],
    [0.266, 0.755],
    [0.264, 0.7],
  ];
  paint.turn(
    [
      [0.3, 0.07],
      [0.318, 0.085],
      [0.318, 0.15],
      [0.3, 0.168],
      [0.225, 0.168],
    ],
    ROUND,
    OFF_WHITE,
  );
  paint.turn(wall, ROUND, OFF_WHITE).turn(bell, ROUND, OFF_WHITE, true);
  paint.turn(lip, ROUND, OFF_WHITE).turn(throat, ROUND, OFF_WHITE, true);
  paint.turn(
    [
      [0.2985, 0.412],
      [0.2985, 0.422],
    ],
    ROUND,
    AMBER,
  );
  for (let i = 0; i < 12; i += 1)
    paint.add(block(0.014, 0.022, 0.2), OFF_WHITE, around(i + 0.5, 12, 0.301, 0.53));
  for (let i = 0; i < 8; i += 1)
    paint.add(box(0.004, 0.034, 0.01), AMBER, around(i + 0.5, 8, 0.369, 0.838));
  // Two oxygen return stacks (x, y, girth, top); the taller one is fed by a duct from the drum.
  for (const [x, y, k, top] of [
    [0.345, 0.385, 1, 1.028],
    [0.43, 0.3, 0.85, 0.87],
  ] as const) {
    const foot: Profile = [
      [0.052 * k, 0.07],
      [0.052 * k, 0.095],
      [0.044 * k, 0.1],
      [0.044 * k, top - 0.128],
    ];
    const collar: Profile = [
      [0.052 * k, top - 0.123],
      [0.052 * k, top - 0.103],
      [0.04 * k, top - 0.098],
    ];
    const hood: Profile = [
      [0.04 * k, top - 0.043],
      [0.058 * k, top - 0.043],
      [0.058 * k, top - 0.028],
    ];
    paint.turn([...foot, ...collar, ...hood, [0.02 * k, top], [0, top]], 24, OFF_WHITE, false, x, y);
    paint.turn(
      [
        [0.0455 * k, top - 0.2],
        [0.0455 * k, top - 0.19],
      ],
      24,
      AMBER,
      false,
      x,
      y,
    );
  }
  paint.add(rod([0.14, 0.254, 0.5], [0.32, 0.369, 0.5], 0.036, 20), OFF_WHITE);
  // Radiator casing, then the cabinet hood.
  paint.add(block(0.17, 0.64, 0.04), OFF_WHITE, at(0.385, -0.1, 0.09));
  paint.add(block(0.18, 0.66, 0.035), OFF_WHITE, at(0.385, -0.1, 0.6125));
  for (const y of [-0.405, 0.205]) {
    for (const x of [0.315, 0.455]) paint.add(block(0.03, 0.03, 0.49), OFF_WHITE, at(x, y, 0.35));
    paint.add(block(0.11, 0.012, 0.47), OFF_WHITE, at(0.385, y, 0.35));
  }
  paint.add(block(0.03, 0.022, 0.49), OFF_WHITE, at(0.455, -0.1, 0.35));
  paint.add(block(0.01, 0.6, 0.49), OFF_WHITE, at(0.307, -0.1, 0.35));
  return paint.add(block(0.11, 0.11, 0.02), OFF_WHITE, at(-0.42, 0.42, 0.42)).build();
}

function buildSteelwork(random: Random): BufferGeometry {
  const steel = new Batch(random, 0.3);
  // Domed intake guard, open enough to read the rotor from above.
  const dome = (radius: number): number => 0.955 - 0.085 * (radius / 0.35) ** 2;
  for (const [radius, segments] of [
    [0.26, 40],
    [0.17, 40],
    [0.09, 24],
  ] as const) {
    steel.add(new TorusGeometry(radius, 0.0042, 5, segments), STEEL, at(CX, CY, dome(radius)));
  }
  const rib = [0.35, 0.25, 0.15, 0.045].map((radius): Point => [radius, 0, dome(radius)]);
  for (let i = 0; i < 8; i += 1) steel.add(pipe(rib, 6, 0.0055, 5), STEEL, around(i, 8, 0, 0));
  steel.turn(
    [
      [0.052, 0.938],
      [0.052, 0.956],
      [0.04, 0.968],
      [0, 0.972],
    ],
    24,
    WORN,
  );
  for (let i = 0; i < 16; i += 1)
    steel.add(cylinder(0.0065, 0.009, 6), WORN, around(i + 0.5, 16, 0.35, 0.866));
  // Guard bars over the oxygen light chamber.
  for (let i = 0; i < 24; i += 1)
    steel.add(cylinder(0.005, 0.19, 6, true), STEEL, around(i, 24, 0.287, 0.26));
  steel.add(new TorusGeometry(0.287, 0.0045, 4, 40), STEEL, at(CX, CY, 0.26));
  // Valve header: bodies, flanges, yokes, bonnets, stubs into the plinth, and a riser to the drum.
  const bonnet: Profile = [
    [0.026, 0.15],
    [0.026, 0.185],
    [0.034, 0.19],
    [0.034, 0.205],
    [0.018, 0.215],
    [0.012, 0.25],
  ];
  steel.add(rod([-0.39, VALVE_Y, HEADER_Z], [0.31, VALVE_Y, HEADER_Z], 0.028, 16), WORN);
  for (const x of VALVE_X) {
    steel.add(new SphereGeometry(0.043, 14, 9), STEEL, at(x, VALVE_Y, 0.122));
    for (const side of [-1, 1]) {
      const [a, b, post] = [x + side * 0.044, x + side * 0.056, x + side * 0.02];
      steel.add(rod([a, VALVE_Y, HEADER_Z], [b, VALVE_Y, HEADER_Z], 0.041, 16, false), WORN);
      steel.add(rod([post, VALVE_Y, 0.2], [post, VALVE_Y, 0.25], 0.004, 6), STEEL);
    }
    steel.turn(bonnet, 16, STEEL, false, x, VALVE_Y);
    steel.add(rod([x, VALVE_Y, HEADER_Z], [x, -0.08, HEADER_Z], 0.022, 14), WORN);
  }
  const riser: Point[] = [
    [0.048, -0.15, 0.5],
    [0.055, -0.22, 0.49],
    [0.045, -0.3, 0.4],
    [0.04, -0.35, 0.22],
  ];
  steel.add(pipe([...riser, [0.04, VALVE_Y, 0.12]], 16, 0.011, 6), STEEL);
  // Bellows pedestals, guide rods and yokes.
  for (const y of BELLOWS_Y) {
    steel.turn(
      [
        [0.07, 0.07],
        [0.07, 0.14],
        [0.06, BELLOWS_Z],
        [0, BELLOWS_Z],
      ],
      20,
      WORN,
      false,
      BELLOWS_X,
      y,
    );
    for (const side of [-0.072, 0.072])
      steel.add(cylinder(0.004, 0.32, 6, true), STEEL, at(BELLOWS_X + side, y, 0.3));
    steel.add(block(0.17, 0.022, 0.014), WORN, at(BELLOWS_X, y, 0.46));
  }
  steel.add(
    rod([BELLOWS_X, BELLOWS_Y[0], HEADER_Z], [BELLOWS_X, BELLOWS_Y[1], HEADER_Z], 0.024, 14),
    WORN,
  );
  // Drum outlets, stack ties, radiator top fins and cabinet vents.
  steel.add(rod([0.1445, 0.2566, 0.5], [0.1655, 0.2701, 0.5], 0.046, 16, false), WORN);
  for (const z of [0.46, 0.56]) {
    steel.add(rod([0.14, -0.048, z], [0.31, -0.048, z], 0.017, 12), STEEL);
    steel.add(rod([0.165, -0.048, z], [0.177, -0.048, z], 0.025, 12, false), WORN);
    steel.add(rod([0.345, 0.385, z], [0.43, 0.3, z], 0.007, 6), STEEL);
  }
  for (let i = 0; i < 12; i += 1)
    steel.add(box(0.13, 0.006, 0.022), STEEL, at(0.385, -0.375 + i * 0.05, 0.64));
  for (let i = 0; i < 5; i += 1)
    steel.add(box(0.07, 0.006, 0.007), WORN, at(-0.42, 0.369, 0.28 + i * 0.022));
  return steel.build();
}

function buildGraphite(random: Random): BufferGeometry {
  const dark = new Batch(random, 0.15);
  dark.turn(
    [
      [0.264, 0.7],
      [0.264, 0.56],
      [0.05, 0.56],
    ],
    ROUND,
    GRAPHITE,
  );
  for (let i = 0; i < 6; i += 1) dark.add(box(0.2, 0.01, 0.04), GRAPHITE, around(i, 6, 0.16, 0.63));
  // Open skid of I-beams: the host provides the ground and the main building.
  const beam = (x: number, y: number, length: number, turn: number): void => {
    for (const z of [0.006, 0.064]) dark.add(box(length, 0.05, 0.012), GRAPHITE, at(x, y, z, turn));
    dark.add(box(length, 0.014, 0.046), GRAPHITE, at(x, y, 0.035, turn));
  };
  for (const y of [-0.43, 0.43]) beam(0, y, 0.94, 0);
  for (const x of [-0.4, 0, 0.39]) beam(x, 0, 0.81, Math.PI / 2);
  for (const x of [-0.14, 0.04, 0.22]) dark.add(box(0.02, 0.07, 0.02), GRAPHITE, at(x, -0.39, 0.08));
  // Radiator core and fins, visible once the louvers open; then the cabinet and its conduit.
  dark.add(box(0.05, 0.58, 0.48), GRAPHITE, at(0.365, -0.1, 0.35));
  for (let i = 0; i < 20; i += 1)
    dark.add(box(0.03, 0.004, 0.47), GRAPHITE, at(0.403, -0.3755 + i * 0.029, 0.35));
  dark.add(block(0.1, 0.1, 0.34), GRAPHITE, at(-0.42, 0.42, 0.24));
  const conduit: Point[] = [
    [-0.42, 0.4, 0.42],
    [-0.425, 0.37, 0.5],
    [-0.41, 0.3, 0.53],
    [-0.35, 0.245, 0.52],
  ];
  return dark.add(pipe(conduit, 12, 0.01, 6), GRAPHITE).build();
}

/** Twisted blade with a lens section. The leading edge (+angle) is high, driving air downwards. */
function buildBlade(): BufferGeometry {
  const section = [
    [0.5, 0],
    [0.22, 0.5],
    [-0.22, 0.5],
    [-0.5, 0],
    [-0.22, -0.5],
    [0.22, -0.5],
  ] as const;
  const sides = section.length;
  const spans = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let s = 0; s <= spans; s += 1) {
    const f = s / spans;
    const radius = MathUtils.lerp(0.058, 0.248, f);
    const pitch = MathUtils.lerp(0.87, 0.42, f);
    section.forEach(([along, across], k) => {
      const c = along * MathUtils.lerp(0.07, 0.115, f);
      const h = across * MathUtils.lerp(0.011, 0.005, f);
      const angle = 0.22 * f * f + (c * Math.cos(pitch) - h * Math.sin(pitch)) / radius;
      positions.push(
        radius * Math.cos(angle),
        radius * Math.sin(angle),
        c * Math.sin(pitch) + h * Math.cos(pitch),
      );
      if (s === spans) return;
      const [a, b] = [s * sides + k, s * sides + ((k + 1) % sides)];
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    });
  }
  const tip = spans * sides;
  for (let k = 1; k < sides - 1; k += 1) indices.push(tip, tip + k, tip + k + 1);
  const blade = new BufferGeometry().setIndex(indices);
  blade.setAttribute('position', new Float32BufferAttribute(positions, 3));
  blade.computeVertexNormals();
  return blade;
}

function buildRotor(random: Random): BufferGeometry {
  const rotor = new Batch(random);
  for (let i = 0; i < BLADES; i += 1) rotor.add(buildBlade(), STEEL, at(0, 0, 0, (i / BLADES) * TAU));
  rotor.turn(
    [
      [0.062, -0.045],
      [0.066, -0.03],
      [0.066, 0.025],
    ],
    24,
    WORN,
    false,
    0,
    0,
  );
  return rotor
    .turn(
      [
        [0.066, 0.025],
        [0.055, 0.048],
        [0.032, 0.066],
        [0, 0.074],
      ],
      24,
      WORN,
      true,
      0,
      0,
    )
    .build();
}

function buildValve(random: Random): BufferGeometry {
  const valve = new Batch(random).add(new TorusGeometry(0.045, 0.0055, 5, 24), AMBER);
  for (let i = 0; i < 3; i += 1)
    valve.add(rod([0, 0, 0], [0.045, 0, 0], 0.0038, 6), WORN, at(0, 0, 0, (i / 3) * TAU));
  return valve
    .add(cylinder(0.011, 0.018, 12), OFF_WHITE)
    .add(cylinder(0.006, 0.09, 8), STEEL, at(0, 0, -0.045))
    .build();
}

const buildLouver = (random: Random): BufferGeometry =>
  new Batch(random)
    .add(block(0.006, 0.27, 0.058), OFF_WHITE)
    .add(box(0.004, 0.2, 0.006), WORN, at(0.0045, 0, 0))
    .build();

/** Corrugated sleeve of unit height: the instance scale along Z is its length. */
function buildBellows(random: Random): BufferGeometry {
  const folds = [0, 1, 2, 3, 4, 5, 6].flatMap((i): [number, number][] => [
    [0.045, i / 7],
    [0.061, (i + 0.35) / 7],
    [0.061, (i + 0.65) / 7],
  ]);
  return new Batch(random).turn([...folds, [0.045, 1]], 20, GRAPHITE, true, 0, 0).build();
}

const buildBellowsCap = (random: Random): BufferGeometry =>
  new Batch(random)
    .turn(
      [
        [0.044, 0],
        [0.066, 0],
        [0.066, 0.016],
        [0.058, 0.022],
        [0, 0.022],
      ],
      20,
      STEEL,
      false,
      0,
      0,
    )
    .add(box(0.16, 0.018, 0.01), WORN, at(0, 0, 0.011))
    .build();

/** Luminous core behind the guard bars, and a ring on the throat floor seen between the blades. */
const buildLight = (random: Random): BufferGeometry =>
  new Batch(random)
    .turn(
      [
        [0.225, 0.168],
        [0.225, 0.35],
      ],
      ROUND,
      OFF_WHITE,
    )
    .turn(
      [
        [0.2, 0.566],
        [0.09, 0.566],
      ],
      ROUND,
      OFF_WHITE,
    )
    .build();

/**
 * Cold mist: three flattened tubes on an inward spiral, over the lip and down through the guard. Opacity falls to
 * zero at both ends and along the thin edges, so no outline shows. `update` rewrites the pooled buffers and
 * creates no objects.
 */
function createMist(random: Random) {
  const rings = MIST_STEPS + 1;
  const vertices = MIST_STRANDS * rings * MIST_SIDES;
  const pooled = (size: number): BufferAttribute =>
    new BufferAttribute(new Float32Array(vertices * size).fill(1), size).setUsage(DynamicDrawUsage);
  const position = pooled(3);
  const normal = pooled(3);
  const color = pooled(4);
  const strands = Array.from({ length: MIST_STRANDS }, (_, s) => ({
    lane: s - (MIST_STRANDS - 1) / 2,
    girth: 0.022 + random() * 0.012,
    offset: random() * TAU,
  }));
  const indices: number[] = [];
  for (let i = 0; i < MIST_STRANDS * rings; i += 1) {
    if (i % rings === MIST_STEPS) continue;
    for (let k = 0; k < MIST_SIDES; k += 1) {
      const [a, b] = [i * MIST_SIDES + k, i * MIST_SIDES + ((k + 1) % MIST_SIDES)];
      indices.push(a, a + MIST_SIDES, b, b, a + MIST_SIDES, b + MIST_SIDES);
    }
  }
  const geometry = new BufferGeometry().setIndex(indices);
  geometry.setAttribute('position', position).setAttribute('normal', normal).setAttribute('color', color);

  const update = (phase: number, density: number): void => {
    for (let ring = 0; ring < MIST_STRANDS * rings; ring += 1) {
      const strand = strands[Math.floor(ring / rings)];
      if (!strand) return;
      const { lane, girth, offset } = strand;
      const q = (ring % rings) / MIST_STEPS;
      // Both waves travel towards the throat (+q).
      const pulse = Math.sin(13 * q - 2.4 * phase + offset);
      const flutter = Math.sin(5.1 * q - 0.9 * phase + offset * 1.7);
      const angle = MathUtils.degToRad(-70 + 450 * q) + lane * 0.1 + 0.03 * flutter;
      const cosAngle = Math.cos(angle);
      const sinAngle = Math.sin(angle);
      const radius = 0.07 + 0.45 * (1 - q) ** 1.7 + lane * 0.014 * (1 - q);
      const climb = 0.35 * MathUtils.smoothstep(q, 0, 0.3) - 0.19 * MathUtils.smoothstep(q, 0.42, 1);
      const height = 0.62 + climb + lane * 0.012 + 0.008 * flutter;
      const fade = MathUtils.smoothstep(q, 0, 0.22) * (1 - MathUtils.smoothstep(q, 0.78, 1));
      const alpha = density * fade * (0.7 + 0.3 * pulse);
      // Lens section in the (radial, vertical) plane, rolled by the flutter.
      const width = girth * (1 - 0.45 * q) * (0.85 + 0.15 * pulse);
      const depth = width * 0.28;
      const cosRoll = Math.cos(0.3 * flutter);
      const sinRoll = Math.sin(0.3 * flutter);
      for (let k = 0; k < MIST_SIDES; k += 1) {
        const vertex = ring * MIST_SIDES + k;
        const c = Math.cos((k / MIST_SIDES) * TAU);
        const d = Math.sin((k / MIST_SIDES) * TAU);
        const reach = radius + width * c * cosRoll - depth * d * sinRoll;
        const z = height + width * c * sinRoll + depth * d * cosRoll;
        position.setXYZ(vertex, CX + reach * cosAngle, CY + reach * sinAngle, z);
        const scale = 1 / Math.hypot(depth * c, width * d);
        const outward = (depth * c * cosRoll - width * d * sinRoll) * scale;
        const upward = (depth * c * sinRoll + width * d * cosRoll) * scale;
        normal.setXYZ(vertex, outward * cosAngle, outward * sinAngle, upward);
        color.setW(vertex, alpha * d * d);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    color.needsUpdate = true;
  };
  return { geometry, update };
}

/** Rises over [a, b], holds, falls over [c, d]. */
const windowed = (u: number, a: number, b: number, c: number, d: number): number =>
  MathUtils.smoothstep(u, a, b) - MathUtils.smoothstep(u, c, d);

export function createCoolingIntake(seed: number): CoolingIntake {
  const random = createRandom(seed);
  const group = new Group();
  group.name = 'cooling-intake';
  const paint = new MeshStandardMaterial({ vertexColors: true, metalness: 0.32, roughness: 0.42 });
  const steel = new MeshStandardMaterial({ vertexColors: true, metalness: 0.78, roughness: 0.36 });
  const graphite = new MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.68 });
  const light = new MeshStandardMaterial({ color: 0x1b2b2a, emissive: 0x8fe3d2, roughness: 0.5 });
  const vapour = new MeshStandardMaterial({
    vertexColors: true,
    color: 0xdbeaf2,
    transparent: true,
    depthWrite: false,
  });

  const meshes: Mesh[] = [];
  const add = <T extends Mesh>(name: string, mesh: T, shadows = true): T => {
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  // Moving parts are culled against the declared envelope, which stays valid in every pose.
  const envelope = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 1.05));
  const addMany = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
  ) => {
    const mesh = add(name, new InstancedMesh(geometry, material, count));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.boundingBox = envelope.clone();
    mesh.boundingSphere = envelope.getBoundingSphere(new Sphere());
    return mesh;
  };

  add('housing', new Mesh(buildHousing(random), paint));
  add('steelwork', new Mesh(buildSteelwork(random), steel));
  add('graphite', new Mesh(buildGraphite(random), graphite));
  add('oxygen-light', new Mesh(buildLight(random), light), false);
  const rotor = add('rotor', new Mesh(buildRotor(random), steel));
  rotor.position.set(CX, CY, 0.735);
  const valves = addMany('valves', buildValve(random), paint, VALVE_X.length);
  const louvers = addMany('louvers', buildLouver(random), paint, LOUVER_Y.length * LOUVER_ROWS);
  const bellows = addMany('bellows', buildBellows(random), graphite, BELLOWS_Y.length);
  const caps = addMany('bellows-caps', buildBellowsCap(random), steel, BELLOWS_Y.length);
  const mist = createMist(random);
  mist.geometry.boundingBox = envelope.clone();
  mist.geometry.boundingSphere = envelope.getBoundingSphere(new Sphere());
  const ribbon = add('mist', new Mesh(mist.geometry, vapour), false);

  // Neighbouring annexes with different seeds do not run in lockstep.
  const phaseOffset = random() * CYCLE;
  const scratch = new Matrix4();
  let posedPhase = Number.NaN;
  let posedLevel = Number.NaN;

  /**
   * Pure function of (phase, level). One cycle: valves open, the bellows fill, valves shut, the bellows compress
   * the charge, and the louvers open wider to shed the heat of compression.
   */
  const pose = (phase: number, level: number): void => {
    if (phase === posedPhase && level === posedLevel) return;
    posedPhase = phase;
    posedLevel = level;
    const u = MathUtils.euclideanModulo(phase / CYCLE, 1);
    const drive = level * (2 - level);
    const open = drive * windowed(u, 0, 0.1, 0.46, 0.56);
    const fill = drive * windowed(u, 0.1, 0.5, 0.58, 0.96);
    const pitch = 1.1 * drive * (0.55 + 0.45 * windowed(u, 0.58, 0.8, 0.86, 1));
    rotor.rotation.z = (phase * ROTOR_SPEED) % TAU;
    for (let i = 0; i < valves.count; i += 1) {
      scratch
        .makeRotationZ(open * Math.PI * 1.5)
        .setPosition(VALVE_X[i] ?? 0, VALVE_Y, 0.285 + open * 0.045);
      valves.setMatrixAt(i, scratch);
    }
    for (let i = 0; i < louvers.count; i += 1) {
      // The upper edge tips inwards, the lower one outwards.
      scratch
        .makeRotationY(-pitch)
        .setPosition(0.449, LOUVER_Y[i % 2] ?? 0, 0.145 + Math.floor(i / 2) * 0.0585);
      louvers.setMatrixAt(i, scratch);
    }
    const length = 0.14 + 0.11 * fill;
    const bulge = 1 + 0.03 * (1 - fill);
    for (let i = 0; i < bellows.count; i += 1) {
      const y = BELLOWS_Y[i] ?? 0;
      bellows.setMatrixAt(i, scratch.makeScale(bulge, bulge, length).setPosition(BELLOWS_X, y, BELLOWS_Z));
      caps.setMatrixAt(i, scratch.makeTranslation(BELLOWS_X, y, BELLOWS_Z + length));
    }
    valves.instanceMatrix.needsUpdate = true;
    louvers.instanceMatrix.needsUpdate = true;
    bellows.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    light.emissiveIntensity = 0.08 + 1.1 * drive + 0.25 * fill;
    ribbon.visible = level > 0;
    if (ribbon.visible) mist.update(phase, drive * 0.28 + open * 0.1);
  };

  let clock = Number.NaN;
  let level = 0;
  /** Integral of the ramped load over time: the machine's own running time. */
  let phase = 0;

  /** Closed-form linear ramp, so the result does not depend on how time is sliced. */
  const advance = (dt: number, target: number): void => {
    const ramp = Math.min(Math.max(dt, 0), Math.abs(target - level) / RAMP_RATE);
    const reached = ramp < dt ? target : level + Math.sign(target - level) * RAMP_RATE * ramp;
    phase += dt < 0 ? level * dt : ((level + reached) / 2) * ramp + target * (dt - ramp);
    level = MathUtils.clamp(reached, 0, 1);
  };

  let disposed = false;
  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const target = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
    const now = Number.isFinite(seconds) ? MathUtils.clamp(seconds, -MAX_SECONDS, MAX_SECONDS) : clock;
    if (Number.isNaN(clock)) {
      // First valid time: behave as if this load had been running since second zero.
      level = target;
      phase = Number.isNaN(now) ? 0 : now * level;
    } else {
      advance(now - clock, target);
    }
    clock = now;
    if (reduced) level = target;
    pose(reduced ? REST_PHASE : phase + phaseOffset, level);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const mesh of meshes) {
      if (mesh instanceof InstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      group.remove(mesh);
    }
    for (const material of [paint, steel, graphite, light, vapour]) material.dispose();
  };

  // Fill every pooled buffer once, then leave the machine parked until the first tick.
  pose(REST_PHASE, 1);
  pose(REST_PHASE, 0);
  return { group, tick, dispose };
}
