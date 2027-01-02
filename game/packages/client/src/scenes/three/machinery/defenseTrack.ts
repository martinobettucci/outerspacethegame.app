/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Perimeter-defence annex: a small articulated pulse turret on an exposed crossed-roller bearing.
 * It only patrols and acquires contacts. It has no firing state, muzzle effect or recoil.
 *
 * Local axes: Z up, ground at z = 0, footprint inside [-.5, .5] on X and Y, height under 1.05.
 * At yaw 0 the barrel points along +X, over its travel lock. Positive yaw turns +X towards +Y.
 *
 * Integration: add `group` to any parent, then call `tick(seconds, activity, reduced)` once per frame.
 *  - seconds:  absolute elapsed time. Any frame rate gives the same pose; a rewind of over 1 s is a seek.
 *  - activity: 0 parks; up to .25 raises the gun off its lock; .25 to 1 widens the patrol arc.
 *              Steps are followed at a mechanical rate (4 s for the full travel), except on the first tick.
 *  - reduced:  shows one still pose, parked or raised, with no time-driven motion.
 * Bare metal needs reflections: the host supplies lighting and `scene.environment`.
 *
 * Ownership: this module owns every geometry, material, texture and instance buffer that it creates.
 * `dispose()` releases those only, detaches `group`, and may be called repeatedly.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import type { Object3D } from 'three';

export interface DefenseTrack {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Mechanical limits in radians and seconds, shared with tests and integration code. */
export const DEFENSE_TRACK_LIMITS = Object.freeze({
  parkElevation: -0.349,
  readyElevation: 0.12,
  maxElevation: 0.65,
  maxYaw: 1.9,
  maxPatrolRate: 2.2,
  deploySeconds: 4,
});

type Point = readonly [number, number];
type Random = () => number;

const { parkElevation: PARK, readyElevation: READY, deploySeconds: DEPLOY_SECONDS } = DEFENSE_TRACK_LIMITS;
const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const SIDES = [-1, 1] as const;
const LIFT_END = 0.25;
const REDUCED_THRESHOLD = 0.05;
const FLYWHEEL_RATE = 4.5;
/** Longest frame gap integrated by the flywheel; it keeps extreme clock jumps finite. */
const MAX_ELAPSED = 3600;
const TRUNNION_Z = 0.55;
const SENSOR_X = -0.085;
const SENSOR_Z = 0.796;
const FLYWHEEL_X = -0.02;
const FLYWHEEL_Z = 0.345;
/** Elevation actuator: foot in turret coordinates, lug in gun coordinates. */
const FOOT_X = 0.13;
const FOOT_Z = 0.225;
const LUG_X = 0.085;
const LUG_Z = -0.075;
/** Half of the slit between the two barrel shells. */
const SLIT_CLOSED = 0.0015;
const SLIT_OPEN = 0.006;
const SURFACE_WIDTH = 64;

/** Each finish owns one row of the roughness/metalness strip, so all surfaces share one material. */
const FINISHES = {
  shell: { row: 0, color: 0xdad9d0, roughness: 0.44, metalness: 0.38, grain: 0.1, edge: 0.92 },
  steel: { row: 1, color: 0x9c9d9c, roughness: 0.33, metalness: 0.93, grain: 0.17, edge: 1.14 },
  dark: { row: 2, color: 0x2d3033, roughness: 0.54, metalness: 0.62, grain: 0.12, edge: 1.55 },
  amber: { row: 3, color: 0xd88a1e, roughness: 0.5, metalness: 0.22, grain: 0.1, edge: 0.9 },
  bronze: { row: 4, color: 0x94794a, roughness: 0.36, metalness: 0.9, grain: 0.14, edge: 1.12 },
  polymer: { row: 5, color: 0x18191b, roughness: 0.88, metalness: 0.02, grain: 0.05, edge: 1.2 },
} as const;
type Finish = keyof typeof FINISHES;
const SURFACE_ROWS = Object.keys(FINISHES).length;

function createRandom(seed: number): Random {
  let state = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Turns a [radius, z] profile around Z. Profile corners stay crisp and the circumference is smooth,
 * unless `faceted`. Walk the outside upwards and the top inwards for outward-facing normals.
 */
function revolve(profile: readonly Point[], segments: number, faceted = false): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let p = 1; p < profile.length; p++) {
    const from = profile[p - 1];
    const to = profile[p];
    if (!from || !to) continue;
    const [r0, z0] = from;
    const [r1, z1] = to;
    const length = Math.hypot(r1 - r0, z1 - z0);
    const nr = (z1 - z0) / length;
    const nz = (r0 - r1) / length;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * TAU;
      const b = ((s + 1) / segments) * TAU;
      const na = faceted ? (a + b) / 2 : a;
      const nb = faceted ? na : b;
      const first = position.length / 3;
      const ca = Math.cos(a),
        sa = Math.sin(a),
        cb = Math.cos(b),
        sb = Math.sin(b);
      position.push(
        r0 * ca,
        r0 * sa,
        z0,
        r0 * cb,
        r0 * sb,
        z0,
        r1 * cb,
        r1 * sb,
        z1,
        r1 * ca,
        r1 * sa,
        z1,
      );
      const xa = nr * Math.cos(na),
        ya = nr * Math.sin(na),
        xb = nr * Math.cos(nb),
        yb = nr * Math.sin(nb);
      normal.push(xa, ya, nz, xb, yb, nz, xb, yb, nz, xa, ya, nz);
      if (r0 > 0) index.push(first, first + 1, first + 2);
      if (r1 > 0) index.push(first, first + 2, first + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Bevelled plate: a counter-clockwise XY outline, extruded and centred on Z. The outline is the outer size. */
function plate(outline: readonly Point[], thickness: number, bevel: number): BufferGeometry {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  return geometry.translate(0, 0, bevel - thickness / 2);
}

function box(width: number, depth: number, height: number, bevel = 0): BufferGeometry {
  if (bevel <= 0) return new BoxGeometry(width, depth, height);
  const x = width / 2;
  const y = depth / 2;
  return plate(
    [
      [x, bevel - y],
      [x, y - bevel],
      [x - bevel, y],
      [bevel - x, y],
      [-x, y - bevel],
      [-x, bevel - y],
      [bevel - x, -y],
      [x - bevel, -y],
    ],
    height,
    bevel,
  );
}

/** Chamfered cylinder centred on Z. */
function rod(radius: number, length: number, segments: number): BufferGeometry {
  const half = length / 2;
  const cut = radius * 0.16;
  return revolve(
    [
      [0, -half],
      [radius - cut, -half],
      [radius, cut - half],
      [radius, half - cut],
      [radius - cut, half],
      [0, half],
    ],
    segments,
  );
}

function hexBolt(radius: number, height: number, chamfered = false): BufferGeometry {
  return revolve(
    chamfered
      ? [
          [radius, 0],
          [radius, height * 0.7],
          [radius * 0.8, height],
          [0, height],
        ]
      : [
          [radius, 0],
          [radius, height],
          [0, height],
        ],
    6,
    true,
  );
}

/** Upper half of a tube (y >= 0), extruded and centred on Z. */
function halfRing(
  inner: number,
  outer: number,
  length: number,
  bevel: number,
  steps: number,
): BufferGeometry {
  const outline: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI;
    outline.push([outer * Math.cos(angle), outer * Math.sin(angle)]);
  }
  for (let i = steps; i >= 0; i--) {
    const angle = (i / steps) * Math.PI;
    outline.push([inner * Math.cos(angle), inner * Math.sin(angle)]);
  }
  return plate(outline, length, bevel);
}

function around(
  count: number,
  radius: number,
  phase: number,
  place: (x: number, y: number, angle: number, i: number) => void,
): void {
  for (let i = 0; i < count; i++) {
    const angle = ((i + phase) / count) * TAU;
    place(radius * Math.cos(angle), radius * Math.sin(angle), angle, i);
  }
}

/** Merges transformed primitives into one geometry carrying colour and surface-strip coordinates. */
class Assembly {
  private readonly random: Random;
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly matrix = new Matrix4();
  private readonly offset = new Vector3();
  private readonly turn = new Quaternion();
  private readonly euler = new Euler();
  private readonly unit = new Vector3(1, 1, 1);
  private readonly point = new Vector3();
  private readonly direction = new Vector3();

  constructor(random: Random) {
    this.random = random;
  }

  /** Consumes `geometry`. Rotations apply about the fixed X, then Y, then Z axes, before translation. */
  add(geometry: BufferGeometry, finish: Finish, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const { row, color, edge } = FINISHES[finish];
    const tone = new Color(color).multiplyScalar(1 + (this.random() - 0.5) * 0.08);
    const phase = this.random();
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const first = this.positions.length / 3;
    this.turn.setFromEuler(this.euler.set(rx, ry, rz, 'ZYX'));
    this.matrix.compose(this.offset.set(x, y, z), this.turn, this.unit);
    for (let i = 0; i < position.count; i++) {
      const p = this.point.fromBufferAttribute(position, i).applyMatrix4(this.matrix);
      const n = this.direction.fromBufferAttribute(normal, i);
      // In primitive space only chamfers have a slanted Z normal: that is where handling wears the finish.
      const slant = Math.abs(n.z);
      const wear = slant > 0.2 && slant < 0.95 ? edge : 1;
      n.transformDirection(this.matrix);
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      this.uvs.push(phase + p.x * 1.3 + p.y * 0.7 + p.z * 2.9, (row + 0.5) / SURFACE_ROWS);
      this.colors.push(tone.r * wear, tone.g * wear, tone.b * wear);
    }
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) this.indices.push(first + (index ? index.getX(i) : i));
    geometry.dispose();
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Fixed part: anchored flange, outer bearing race and the travel lock that receives the parked barrel. */
function buildBase(part: Assembly): Assembly {
  part.add(
    revolve(
      [
        [0.46, 0],
        [0.46, 0.026],
        [0.448, 0.038],
        [0.402, 0.038],
        [0.392, 0.05],
        [0.392, 0.112],
        [0.384, 0.12],
        [0.372, 0.12],
      ],
      64,
    ),
    'shell',
  );
  part.add(
    revolve(
      [
        [0.3945, 0.081],
        [0.3945, 0.089],
        [0.391, 0.089],
      ],
      64,
    ),
    'amber',
  );
  part.add(
    revolve(
      [
        [0.374, 0.1],
        [0.374, 0.15],
        [0.366, 0.158],
        [0.34, 0.158],
        [0.334, 0.152],
        [0.334, 0.108],
      ],
      80,
    ),
    'steel',
  );
  part.add(
    revolve(
      [
        [0.334, 0.108],
        [0.3, 0.108],
      ],
      80,
    ),
    'dark',
  );
  part.add(box(0.024, 0.006, 0.004), 'amber', 0.353, 0, 0.159);
  around(16, 0.353, 0.5, (x, y) => part.add(hexBolt(0.0075, 0.007), 'dark', x, y, 0.158));
  around(16, 0.425, 0.5, (x, y) => part.add(hexBolt(0.0115, 0.011, true), 'steel', x, y, 0.038));
  around(8, 0.388, 0.5, (x, y, angle) =>
    part.add(
      plate(
        [
          [0, 0],
          [0.05, 0],
          [0, 0.05],
        ],
        0.012,
        0.002,
      ),
      'shell',
      x,
      y,
      0.036,
      QUARTER,
      0,
      angle,
    ),
  );
  around(4, 1, 0.5, (x, y, angle) => {
    const padX = Math.sign(x),
      padY = Math.sign(y);
    part.add(box(0.15, 0.15, 0.03, 0.006), 'steel', padX * 0.4, padY * 0.4, 0.015);
    part.add(box(0.18, 0.07, 0.046, 0.006), 'shell', x * 0.445, y * 0.445, 0.027, 0, 0, angle);
    part.add(box(0.01, 0.073, 0.049), 'amber', x * 0.5, y * 0.5, 0.027, 0, 0, angle);
    part.add(
      revolve(
        [
          [0.03, 0],
          [0.03, 0.004],
          [0, 0.004],
        ],
        16,
      ),
      'dark',
      padX * 0.425,
      padY * 0.425,
      0.03,
    );
    part.add(hexBolt(0.02, 0.018, true), 'steel', padX * 0.425, padY * 0.425, 0.034);
  });
  part.add(box(0.07, 0.13, 0.07, 0.008), 'dark', -0.425, 0, 0.055);
  for (const side of SIDES) {
    part.add(rod(0.014, 0.024, 12), 'steel', -0.425, side * 0.032, 0.096);
    part.add(
      plate(
        [
          [0.385, 0],
          [0.445, 0],
          [0.378, 0.312],
          [0.342, 0.312],
        ],
        0.022,
        0.004,
      ),
      'shell',
      0,
      side * 0.032,
      0.036,
      QUARTER,
    );
  }
  part.add(rod(0.008, 0.094, 12), 'steel', 0.386, 0, 0.2, QUARTER);
  // The lock is placed from the parked barrel axis; `drop` is measured square to that axis.
  const lock = (
    geometry: BufferGeometry,
    finish: Finish,
    drop: number,
    rx: number,
    ry: number,
    rz: number,
  ): void => {
    const x = 0.395 * Math.cos(PARK) + drop * Math.sin(PARK);
    const z = TRUNNION_Z + 0.395 * Math.sin(PARK) - drop * Math.cos(PARK);
    part.add(geometry, finish, x, 0, z, rx, ry, rz);
  };
  lock(box(0.04, 0.092, 0.03, 0.005), 'steel', 0.06, 0, -PARK, 0);
  lock(box(0.043, 0.095, 0.005), 'amber', 0.062, 0, -PARK, 0);
  lock(halfRing(0.037, 0.048, 0.03, 0.002, 12).rotateZ(Math.PI), 'polymer', 0, QUARTER - PARK, 0, QUARTER);
  return part;
}

/** Crossed rollers in their bronze cage. One amber separator makes the half-speed travel readable. */
function buildCage(part: Assembly): Assembly {
  part.add(
    revolve(
      [
        [0.331, 0.124],
        [0.331, 0.13],
        [0.309, 0.13],
        [0.309, 0.124],
      ],
      80,
    ),
    'bronze',
  );
  around(36, 0.32, 0, (x, y, angle, i) => {
    const tilt = i % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
    part.add(
      revolve(
        [
          [0, -0.0085],
          [0.0105, -0.0085],
          [0.0105, 0.0085],
          [0, 0.0085],
        ],
        10,
      ),
      'steel',
      x,
      y,
      0.137,
      0,
      tilt,
      angle,
    );
  });
  around(36, 0.32, 0.5, (x, y, angle, i) =>
    part.add(box(0.022, 0.01, 0.016), i === 0 ? 'amber' : 'bronze', x, y, 0.135, 0, 0, angle),
  );
  return part;
}

/** Slewing part: inner race, deck, yoke, gyro guards, radiator and the arch carrying the sensor. */
function buildTurret(part: Assembly): Assembly {
  part.add(
    revolve(
      [
        [0.306, 0.112],
        [0.306, 0.152],
        [0.3, 0.158],
        [0.25, 0.158],
      ],
      80,
    ),
    'steel',
  );
  part.add(
    revolve(
      [
        [0.258, 0.156],
        [0.258, 0.184],
        [0.248, 0.196],
        [0, 0.196],
      ],
      48,
    ),
    'shell',
  );
  part.add(box(0.024, 0.006, 0.004), 'amber', 0.282, 0, 0.159);
  around(16, 0.278, 0.5, (x, y) => part.add(hexBolt(0.0075, 0.007), 'dark', x, y, 0.158));
  for (const side of SIDES) {
    const outward = -side * QUARTER;
    part.add(
      plate(
        [
          [-0.17, 0.19],
          [0.15, 0.19],
          [0.145, 0.3],
          [0.085, 0.6],
          [0.045, 0.64],
          [-0.055, 0.64],
          [-0.12, 0.56],
          [-0.172, 0.34],
        ],
        0.052,
        0.006,
      ),
      'shell',
      0,
      side * 0.15,
      0,
      QUARTER,
    );
    part.add(box(0.004, 0.012, 0.2), 'amber', 0.115, side * 0.15, 0.45, 0, -0.197);
    part.add(
      revolve(
        [
          [0.066, 0],
          [0.066, 0.012],
          [0.06, 0.018],
          [0.04, 0.018],
          [0.036, 0.026],
          [0, 0.026],
        ],
        32,
      ),
      'steel',
      0,
      side * 0.174,
      TRUNNION_Z,
      outward,
    );
    around(6, 0.05, 0.5, (x, z) =>
      part.add(hexBolt(0.006, 0.005), 'dark', x, side * 0.192, TRUNNION_Z + z, outward),
    );
    part.add(
      revolve(
        [
          [0.07, 0],
          [0.07, 0.05],
          [0.066, 0.054],
          [0.061, 0.054],
          [0.061, 0],
        ],
        32,
      ),
      'shell',
      FLYWHEEL_X,
      side * 0.174,
      FLYWHEEL_Z,
      outward,
    );
    part.add(box(0.128, 0.006, 0.012), 'dark', FLYWHEEL_X, side * 0.2255, FLYWHEEL_Z);
    part.add(rod(0.013, 0.01, 12), 'bronze', FLYWHEEL_X, side * 0.227, FLYWHEEL_Z, QUARTER);
    for (let i = 0; i < 4; i++)
      part.add(box(0.09, 0.008, 0.007), 'dark', -0.01, side * 0.178, 0.214 + i * 0.016);
    part.add(box(0.034, 0.05, 0.04, 0.004), 'steel', FOOT_X, side * 0.06, 0.212);
    part.add(box(0.055, 0.03, 0.19, 0.005), 'shell', SENSOR_X, side * 0.15, 0.665);
  }
  part.add(box(0.14, 0.2, 0.075, 0.008), 'dark', -0.03, 0, 0.232);
  part.add(box(0.1, 0.16, 0.012, 0.004), 'shell', -0.03, 0, 0.274);
  part.add(box(0.04, 0.25, 0.15, 0.008), 'shell', -0.148, 0, 0.275);
  for (let i = 0; i < 9; i++) part.add(box(0.03, 0.008, 0.12), 'dark', -0.18, (i - 4) * 0.024, 0.275);
  part.add(box(0.08, 0.34, 0.03, 0.006), 'shell', SENSOR_X, 0, 0.765);
  part.add(
    revolve(
      [
        [0.046, 0],
        [0.046, 0.01],
        [0.04, 0.016],
        [0, 0.016],
      ],
      24,
    ),
    'steel',
    SENSOR_X,
    0,
    0.78,
  );
  return part;
}

/** Elevating part, around the trunnion axis: receiver, heat sinks, barrel sleeve and guide yoke. */
function buildGun(part: Assembly): Assembly {
  part.add(
    plate(
      [
        [-0.17, -0.045],
        [-0.14, -0.065],
        [0.1, -0.065],
        [0.135, -0.035],
        [0.135, 0.04],
        [0.095, 0.065],
        [-0.15, 0.065],
        [-0.17, 0.04],
      ],
      0.19,
      0.007,
    ),
    'shell',
    0,
    0,
    0,
    QUARTER,
  );
  part.add(rod(0.034, 0.252, 24), 'steel', 0, 0, 0, QUARTER);
  part.add(box(0.17, 0.15, 0.008, 0.002), 'dark', -0.03, 0, 0.068);
  for (let i = 0; i < 10; i++) part.add(box(0.16, 0.005, 0.036), 'dark', -0.03, (i - 4.5) * 0.015, 0.088);
  for (let i = 0; i < 5; i++) part.add(box(0.022, 0.14, 0.006), 'dark', -0.178, 0, (i - 2) * 0.016);
  part.add(rod(0.02, 0.16, 20), 'dark', -0.06, 0, -0.07, 0, QUARTER);
  part.add(
    revolve(
      [
        [0.06, 0],
        [0.06, 0.012],
        [0.052, 0.018],
        [0.044, 0.018],
      ],
      32,
    ),
    'steel',
    0.128,
    0,
    0,
    0,
    QUARTER,
  );
  part.add(
    revolve(
      [
        [0.044, 0.13],
        [0.044, 0.205],
        [0.0405, 0.205],
        [0.0405, 0.15],
      ],
      32,
    ),
    'dark',
    0,
    0,
    0,
    0,
    QUARTER,
  );
  for (let i = 0; i < 4; i++) {
    part.add(
      revolve(
        [
          [0.044, 0],
          [0.054, 0],
          [0.054, 0.006],
          [0.044, 0.006],
        ],
        24,
      ),
      'steel',
      0.151 + i * 0.015,
      0,
      0,
      0,
      QUARTER,
    );
  }
  part.add(
    revolve(
      [
        [0.046, -0.009],
        [0.054, -0.009],
        [0.054, 0.009],
        [0.046, 0.009],
        [0.046, -0.009],
      ],
      32,
    ),
    'steel',
    0.335,
    0,
    0,
    0,
    QUARTER,
  );
  part.add(
    revolve(
      [
        [0.0535, -0.0025],
        [0.0555, -0.002],
        [0.0555, 0.002],
        [0.0535, 0.0025],
      ],
      32,
    ),
    'amber',
    0.335,
    0,
    0,
    0,
    QUARTER,
  );
  for (const side of SIDES) {
    part.add(box(0.07, 0.006, 0.06), 'dark', -0.1, side * 0.0955, 0);
    part.add(rod(0.0045, 0.215, 8), 'steel', 0.2375, side * 0.049, 0, 0, QUARTER);
    part.add(box(0.03, 0.04, 0.03, 0.003), 'steel', LUG_X, side * 0.06, -0.07);
  }
  return part;
}

/** One barrel shell above the slit, in gun coordinates. The lower shell is the same part turned over. */
function buildBarrelShell(part: Assembly): Assembly {
  const tube = (geometry: BufferGeometry, finish: Finish, x: number): void => {
    part.add(geometry, finish, x, 0, 0, QUARTER, 0, QUARTER);
  };
  tube(halfRing(0.017, 0.034, 0.25, 0.0018, 16), 'steel', 0.315);
  tube(halfRing(0.017, 0.0415, 0.035, 0.003, 16), 'dark', 0.4525);
  tube(halfRing(0.0135, 0.0172, 0.27, 0.0008, 12), 'bronze', 0.332);
  tube(halfRing(0.0335, 0.0375, 0.012, 0.001, 10), 'dark', 0.36);
  tube(halfRing(0.033, 0.0352, 0.005, 0.0006, 10), 'amber', 0.425);
  return part.add(box(0.11, 0.014, 0.012, 0.003), 'shell', 0.265, 0, 0.038);
}

function buildSensor(part: Assembly): Assembly {
  part.add(rod(0.028, 0.026, 16), 'dark', 0, 0, 0.012);
  part.add(
    plate(
      [
        [-0.05, 0.02],
        [0.045, 0.02],
        [0.06, 0.03],
        [0.06, 0.095],
        [0.035, 0.12],
        [-0.05, 0.12],
        [-0.06, 0.11],
        [-0.06, 0.03],
      ],
      0.17,
      0.005,
    ),
    'shell',
    0,
    0,
    0,
    QUARTER,
  );
  part.add(
    revolve(
      [
        [0.03, 0],
        [0.03, 0.012],
        [0.027, 0.016],
        [0.022, 0.016],
        [0.022, 0.003],
      ],
      24,
    ),
    'dark',
    0.058,
    -0.035,
    0.0625,
    0,
    QUARTER,
  );
  part.add(
    revolve(
      [
        [0.018, 0],
        [0.018, 0.01],
        [0.014, 0.01],
        [0.014, 0.002],
      ],
      20,
    ),
    'steel',
    0.058,
    0.04,
    0.0625,
    0,
    QUARTER,
  );
  part.add(box(0.004, 0.05, 0.004), 'amber', 0.0605, 0.04, 0.088);
  part.add(box(0.05, 0.156, 0.006, 0.002), 'shell', 0.07, 0, 0.1);
  for (let i = 0; i < 5; i++) part.add(box(0.014, 0.13, 0.005), 'dark', -0.063, 0, 0.04 + i * 0.015);
  part.add(
    revolve(
      [
        [0.03, 0],
        [0.03, 0.02],
        [0.026, 0.03],
        [0.012, 0.034],
        [0, 0.034],
      ],
      20,
    ),
    'dark',
    -0.01,
    -0.035,
    0.119,
  );
  return part.add(rod(0.0028, 0.1, 8), 'steel', -0.04, 0.06, 0.165);
}

function buildOptic(part: Assembly): Assembly {
  part.add(
    revolve(
      [
        [0.022, 0.004],
        [0.017, 0.009],
        [0.009, 0.012],
        [0, 0.013],
      ],
      24,
    ),
    'polymer',
    0.058,
    -0.035,
    0.0625,
    0,
    QUARTER,
  );
  return part.add(
    revolve(
      [
        [0.014, 0.003],
        [0.008, 0.007],
        [0, 0.008],
      ],
      16,
    ),
    'polymer',
    0.058,
    0.04,
    0.0625,
    0,
    QUARTER,
  );
}

/** Two flywheels on one Y axis, so the stabiliser can be read from either side. */
function buildGyro(part: Assembly): Assembly {
  for (const side of SIDES) {
    const y = side * 0.2;
    part.add(
      revolve(
        [
          [0.055, -0.015],
          [0.055, 0.015],
          [0.05, 0.018],
          [0.042, 0.018],
          [0.04, 0.015],
          [0.04, -0.015],
          [0.042, -0.018],
          [0.05, -0.018],
          [0.055, -0.015],
        ],
        24,
      ),
      'steel',
      0,
      y,
      0,
      QUARTER,
    );
    part.add(rod(0.012, 0.044, 12), 'bronze', 0, y, 0, QUARTER);
    around(3, 0.026, 0, (x, z, angle) => part.add(box(0.034, 0.012, 0.009), 'dark', x, y, -z, 0, angle));
    part.add(box(0.008, 0.0385, 0.012), 'amber', 0.046, y, 0);
  }
  return part;
}

/** Cylinder along +X from its foot; piston along -X from the gun lug. Both lie on the same line. */
function buildCylinder(part: Assembly): Assembly {
  for (const side of SIDES) {
    part.add(
      revolve(
        [
          [0, 0.012],
          [0.017, 0.012],
          [0.017, 0.16],
          [0.013, 0.17],
          [0.0085, 0.17],
        ],
        16,
      ),
      'dark',
      0,
      side * 0.06,
      0,
      0,
      QUARTER,
    );
    part.add(rod(0.014, 0.034, 12), 'steel', 0, side * 0.06, 0, QUARTER);
  }
  return part;
}

function buildPiston(part: Assembly): Assembly {
  for (const side of SIDES) {
    part.add(rod(0.0085, 0.19, 12), 'steel', -0.095, side * 0.06, 0, 0, QUARTER);
    part.add(rod(0.013, 0.044, 12), 'steel', 0, side * 0.06, 0, QUARTER);
  }
  return part;
}

/** Brushed roughness (G) and metalness (B), one row per finish. Generated in memory, never downloaded. */
function createSurfaceStrip(random: Random): DataTexture {
  const data = new Uint8Array(SURFACE_WIDTH * SURFACE_ROWS * 4);
  for (const { row, roughness, metalness, grain } of Object.values(FINISHES)) {
    let streak = 0;
    for (let x = 0; x < SURFACE_WIDTH; x++) {
      streak = streak * 0.6 + (random() - 0.5) * 0.8;
      const offset = (row * SURFACE_WIDTH + x) * 4;
      data[offset] = 255;
      data[offset + 1] = Math.round(255 * MathUtils.clamp(roughness + streak * grain, 0.05, 1));
      data[offset + 2] = Math.round(255 * metalness);
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, SURFACE_WIDTH, SURFACE_ROWS, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Patrol keys are packed as [time, yaw, elevation, lock]. The last key repeats the first, closing the loop. */
const STRIDE = 4;
const EASE_PEAK = 1.875; // Peak speed of smootherstep relative to its average.

function createPatrol(random: Random): Float64Array {
  let time = 0,
    yaw = 0,
    elevation: number = READY;
  const keys: number[] = [time, yaw, elevation, 0];
  const move = (
    nextYaw: number,
    nextElevation: number,
    lock: number,
    rate: number,
    minimum: number,
  ): void => {
    const travel = Math.max(Math.abs(nextYaw - yaw), Math.abs(nextElevation - elevation) * 1.5);
    time += Math.max(minimum, (EASE_PEAK * travel) / rate);
    yaw = nextYaw;
    elevation = nextElevation;
    keys.push(time, yaw, elevation, lock);
  };
  for (let cycle = 0; cycle < 6; cycle++) {
    const side = cycle % 2 === 0 ? 1 : -1;
    move(side * (0.7 + random() * 0.8), READY + random() * 0.12, 0, 0.8, 1.6);
    move(yaw, elevation, 0, 1, 0.8 + random() * 0.9);
    move(-side * (0.5 + random() * 0.9), READY + random() * 0.12, 0, 0.8, 1.6);
    move(yaw, elevation, 0, 1, 0.8 + random() * 0.9);
    const bearing = (random() < 0.5 ? -1 : 1) * (0.4 + random() * 1.3);
    move(bearing, 0.3 + random() * 0.3, 0, DEFENSE_TRACK_LIMITS.maxPatrolRate, 0.5);
    move(yaw, elevation, 1, 1, 0.4);
    move(yaw + (random() - 0.5) * 0.36, elevation + 0.05, 1, 0.5, 2.6 + random());
    move(yaw, elevation, 0, 1, 0.6);
  }
  move(0, READY, 0, 0.8, 1.6);
  return Float64Array.from(keys);
}

function blendKey(patrol: Float64Array, row: number, channel: number, blend: number): number {
  return MathUtils.lerp(patrol[row + channel] ?? 0, patrol[row + STRIDE + channel] ?? 0, blend);
}

export function createDefenseTrack(seed: number): DefenseTrack {
  const random = createRandom(seed);
  const strip = createSurfaceStrip(random);
  const surface = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    roughnessMap: strip,
    metalnessMap: strip,
  });
  const glass = new MeshStandardMaterial({
    color: 0x0c171b,
    roughness: 0.12,
    metalness: 0.15,
    emissive: 0x57bfcc,
    emissiveIntensity: 0.15,
  });
  const geometries: BufferGeometry[] = [];
  const group = new Group();
  group.name = 'defense-track';

  const register = <T extends Mesh>(mesh: T, name: string, parent: Object3D, castShadow: boolean): T => {
    geometries.push(mesh.geometry);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = mesh.material === surface;
    parent.add(mesh);
    return mesh;
  };
  // Only the silhouette casts shadows: 10 colour draws plus 4 for one shadow light stays within 14.
  const attach = (
    name: string,
    build: (part: Assembly) => Assembly,
    parent: Object3D,
    castShadow = false,
    material = surface,
  ): Mesh => register(new Mesh(build(new Assembly(random)).build(), material), name, parent, castShadow);

  attach('base', buildBase, group);
  const cage = attach('bearing-cage', buildCage, group);
  const turret = attach('turret', buildTurret, group, true);
  const cylinder = attach('actuator-cylinder', buildCylinder, turret);
  const piston = attach('actuator-piston', buildPiston, turret);
  const gyro = attach('gyro', buildGyro, turret);
  const sensor = attach('sensor', buildSensor, turret, true);
  attach('optic', buildOptic, sensor, false, glass);
  const gun = attach('gun', buildGun, turret, true);
  const barrel = register(
    new InstancedMesh(buildBarrelShell(new Assembly(random)).build(), surface, 2),
    'split-barrel',
    gun,
    true,
  );
  const patrol = createPatrol(random);

  cylinder.position.set(FOOT_X, 0, FOOT_Z);
  gyro.position.set(FLYWHEEL_X, 0, FLYWHEEL_Z);
  sensor.position.set(SENSOR_X, 0, SENSOR_Z);
  gun.position.set(0, 0, TRUNNION_Z);

  const shellMatrix = new Matrix4();
  let slit = -1;
  const setSlit = (next: number): void => {
    if (next === slit) return;
    slit = next;
    barrel.setMatrixAt(0, shellMatrix.makeTranslation(0, 0, next));
    barrel.setMatrixAt(1, shellMatrix.makeRotationX(Math.PI).setPosition(0, 0, -next));
    barrel.instanceMatrix.needsUpdate = true;
  };
  barrel.instanceMatrix.setUsage(DynamicDrawUsage);
  // Bounds are taken once at the widest slit, so they enclose every later pose.
  setSlit(SLIT_OPEN);
  barrel.computeBoundingBox();
  barrel.computeBoundingSphere();

  let disposed = false;
  let previous = Number.NaN;
  let deploy = 0;
  let spin = 0;

  const pose = (seconds: number): void => {
    const lift = MathUtils.smootherstep(deploy, 0, LIFT_END);
    // The gun is fully clear of the travel lock before this leaves zero, and until it returns there.
    const authority = MathUtils.smootherstep(deploy, LIFT_END, 1);
    let yaw = 0;
    let elevation = PARK + (READY - PARK) * lift;
    let lock = 0;
    let scan = 0;
    if (authority > 0) {
      const last = patrol.length - STRIDE;
      const period = patrol[last] ?? 1;
      const phase = ((seconds % period) + period) % period;
      let row = 0;
      while (row + STRIDE < last && (patrol[row + STRIDE] ?? 0) <= phase) row += STRIDE;
      const blend = MathUtils.smootherstep(phase, patrol[row] ?? 0, patrol[row + STRIDE] ?? 1);
      yaw = blendKey(patrol, row, 1, blend) * authority;
      elevation += (blendKey(patrol, row, 2, blend) - READY) * authority;
      lock = blendKey(patrol, row, 3, blend) * authority;
      scan = Math.sin(seconds * 0.7) * 0.6 * authority * (1 - lock);
    }
    turret.rotation.z = yaw;
    cage.rotation.z = yaw / 2; // Rolling elements advance at half the speed of the inner race.
    gun.rotation.y = -elevation;
    sensor.rotation.z = scan;
    gyro.rotation.y = spin;

    const cos = Math.cos(elevation);
    const sin = Math.sin(elevation);
    const lugX = LUG_X * cos - LUG_Z * sin;
    const lugZ = TRUNNION_Z + LUG_X * sin + LUG_Z * cos;
    piston.position.set(lugX, 0, lugZ);
    piston.rotation.y = cylinder.rotation.y = -Math.atan2(lugZ - FOOT_Z, lugX - FOOT_X);

    setSlit(MathUtils.lerp(SLIT_CLOSED, SLIT_OPEN, lock));
    glass.emissiveIntensity = 0.15 + 0.35 * lift + 0.9 * lock;
  };
  pose(0);

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const started = Number.isFinite(previous);
      const now = Number.isFinite(seconds) ? seconds : started ? previous : 0;
      const wanted = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
      if (reduced) {
        deploy = wanted > REDUCED_THRESHOLD ? LIFT_END : 0;
      } else if (!started || now < previous - 1) {
        deploy = wanted;
      } else {
        // Exact integration of a constant-rate ramp followed by a plateau, whatever the frame length.
        const elapsed = MathUtils.clamp(now - previous, 0, MAX_ELAPSED);
        const start = deploy;
        const ramp = Math.min(elapsed, Math.abs(wanted - start) * DEPLOY_SECONDS);
        deploy = ramp < elapsed ? wanted : start + (Math.sign(wanted - start) * ramp) / DEPLOY_SECONDS;
        spin = (spin + FLYWHEEL_RATE * (((start + deploy) / 2) * ramp + deploy * (elapsed - ramp))) % TAU;
      }
      previous = now;
      pose(now);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      barrel.dispose();
      for (const geometry of geometries) geometry.dispose();
      surface.dispose();
      glass.dispose();
      strip.dispose();
    },
  };
}
