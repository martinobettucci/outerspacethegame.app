/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Ore crusher annex: a self-contained animated diorama made of real geometry.
 *
 * Axes (local to `group`): +X is the feed direction, Y runs across the belt, +Z is up, ground is z = 0. The model stays
 * inside x, y in [-0.5, 0.5] and z in [0, 1.05]; the host places, rotates and scales `group`.
 * Process: ore leaves the tail boot (-X), climbs on the apron chain, tips over the head sprocket, drops on the inlet
 * roller and is drawn through the nip. It stays hidden, as if returning underground, until its flight is back in the boot.
 * Inputs: `tick(seconds, activity, reduced)` takes absolute elapsed seconds and a drive level in 0..1.
 *  - activity 0 coasts to rest in under two seconds, then the beacon pulses slowly (far below 3 flashes/s);
 *  - reduced holds one still pose without dust, with a steady beacon if activity is 0;
 *  - non-finite activity counts as 0, non-finite seconds as "no time elapsed", a rewound clock resynchronises.
 * Ownership: geometries, materials and instance buffers are created once here and released by `dispose()`, which also
 * detaches `group` from its parent. Objects the host adds under `group` are never disposed.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';

export interface OreConveyor {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

// Belt line. The pitch is derived so that both sprockets mesh exactly with the chain.
const CY = -0.08;
const TAIL_X = -0.385,
  TAIL_Z = 0.135,
  HEAD_X = 0.075,
  HEAD_Z = 0.585;
const SLOPE = Math.atan2(HEAD_Z - TAIL_Z, HEAD_X - TAIL_X),
  COS = Math.cos(SLOPE),
  SIN = Math.sin(SLOPE);
const RUN = Math.hypot(HEAD_X - TAIL_X, HEAD_Z - TAIL_Z);
const SLATS = 38,
  SPROCKET_TEETH = 8,
  TAU = Math.PI * 2;
const PITCH = (2 * RUN) / (SLATS - SPROCKET_TEETH);
const TRACK_R = (SPROCKET_TEETH * PITCH) / TAU,
  BEND = Math.PI * TRACK_R;
const LOOP = SLATS * PITCH,
  RELEASE = RUN + 1.2 * TRACK_R;
// Crushing rollers. Odd tooth counts make a tooth face a gap at the nip without any phase offset.
const NIP_X = 0.265,
  ROLL_LEFT = NIP_X - 0.084,
  ROLL_RIGHT = NIP_X + 0.084;
const ROLL_Z = 0.4,
  ROLL_R = 0.07,
  ROLL_TIP = 0.086;
// Motion, in local units and seconds. ROLL_RATIO is roller radians per belt unit; GRAB and PULL are roller radians.
const BELT_SPEED = 0.14,
  ROLL_RATIO = 13,
  DRIVE_RATE = 4,
  MAX_STEP = 0.25;
const FALL_TIME = 0.32,
  GRAB = 0.95,
  PULL = 0.6,
  PUFF_LIFE = 0.5,
  BEACON_PERIOD = 2.4;
const ROCKS = 44,
  PUFFS = 6;

const SIDES = [-1, 1] as const;
const AXIS_Y = new Vector3(0, 1, 0);
const OFF_WHITE = new Color(0xdcdad2),
  AMBER = new Color(0xe0961a),
  STEEL = new Color(0xa2a4a6),
  WHITE = new Color(0xffffff);
const WORN = new Color(0x6d6e70),
  GRAPHITE = new Color(0x343a3f),
  RUBBER = new Color(0x1d1f21);

interface Rock {
  readonly slat: number;
  readonly lead: number;
  readonly lane: number;
  readonly lift: number;
  readonly radius: number;
  readonly spin: number;
  readonly rest: Quaternion;
  stage: 'ride' | 'fall' | 'crush' | 'buried';
  clock: number; // seconds while falling, roller radians while crushed
}
interface Puff {
  age: number;
  y: number;
  strength: number;
  readonly turn: number;
}
interface Batch {
  add(tint: Color, ...parts: BufferGeometry[]): void;
  build(): BufferGeometry;
}
interface Shell {
  readonly paint: Batch;
  readonly steel: Batch;
  readonly dark: Batch;
}

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));
const wrap = (n: number, period: number): number => ((n % period) + period) % period;
/** Point in the belt frame: distance along the climb, offset across, height above the sprocket centre line. */
const belt = (s: number, y: number, h: number): Vector3 =>
  v(TAIL_X + COS * s - SIN * h, CY + y, TAIL_Z + SIN * s + COS * h);

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chain pose at a distance along the loop, written into `out`; `tilt` is the rotation about +Y. */
function trackPose(distance: number, out: { x: number; z: number; tilt: number }): void {
  const s = wrap(distance, LOOP);
  const climbing = s < RUN,
    returning = s >= RUN + BEND;
  const along = climbing ? s : Math.max(0, returning ? 2 * RUN + BEND - s : RUN);
  const turned = climbing
    ? 0
    : returning
      ? Math.PI + Math.max(0, s - 2 * RUN - BEND) / TRACK_R
      : (s - RUN) / TRACK_R;
  out.tilt = turned - SLOPE;
  out.x = TAIL_X + COS * along + TRACK_R * Math.sin(out.tilt);
  out.z = TAIL_Z + SIN * along + TRACK_R * Math.cos(out.tilt);
}

/** Merges parts sharing a material. Tint, per-part wear and ground grime are baked in vertex colours. */
function createBatch(random: () => number, grime = 0): Batch {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [];
  return {
    add(tint, ...parts) {
      for (const part of parts) {
        const flat = part.index === null ? part : part.toNonIndexed();
        const p = flat.getAttribute('position'),
          n = flat.getAttribute('normal');
        const wear = 1 - 0.07 * random();
        for (let i = 0; i < p.count; i++) {
          const shade = wear * (1 - grime * Math.exp(-Math.max(0, p.getZ(i)) / 0.09));
          position.push(p.getX(i), p.getY(i), p.getZ(i));
          normal.push(n.getX(i), n.getY(i), n.getZ(i));
          color.push(tint.r * shade, tint.g * shade, tint.b * shade);
        }
        flat.dispose();
        part.dispose();
      }
    },
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
      return geometry;
    },
  };
}

/** Flat-shaded solid from convex faces, each wound away from the common centre. */
function faceted(faces: readonly (readonly Vector3[])[]): BufferGeometry {
  const points = faces.flat(),
    out: number[] = [];
  const centre = points
    .reduce((sum, p) => sum.add(p), new Vector3())
    .divideScalar(Math.max(1, points.length));
  for (const face of faces)
    for (let i = 1; i + 1 < face.length; i++) {
      const a = face[0],
        b = face[i],
        c = face[i + 1];
      if (!a || !b || !c) continue;
      const outward = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().sub(centre)) >= 0;
      for (const p of outward ? [a, b, c] : [a, c, b]) out.push(p.x, p.y, p.z);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(out, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const box = (w: number, d: number, h: number, x = 0, y = 0, z = 0): BufferGeometry =>
  new BoxGeometry(w, d, h).translate(x, y, z);

/** Box with chamfered edges, so that large panels catch a highlight along their outline. */
function bevelBox(w: number, d: number, h: number, x = 0, y = 0, z = 0, bevel = 0.005): BufferGeometry {
  const half = v(w / 2, d / 2, h / 2),
    faces: Vector3[][] = [];
  // Corner given by its signs on `axis` and the two following axes, pushed out to the surface facing `face`.
  const point = (axis: number, signs: readonly [number, number, number], face: number): Vector3 => {
    const out = new Vector3();
    signs.forEach((sign, k) => {
      const i = (axis + k) % 3;
      out.setComponent(i, sign * (half.getComponent(i) - (i === face ? 0 : bevel)));
    });
    return out;
  };
  for (const axis of [0, 1, 2])
    for (const s of SIDES) {
      const m = (axis + 1) % 3,
        n = (axis + 2) % 3;
      faces.push([
        point(axis, [s, -1, -1], axis),
        point(axis, [s, 1, -1], axis),
        point(axis, [s, 1, 1], axis),
        point(axis, [s, -1, 1], axis),
      ]);
      for (const t of SIDES) {
        faces.push([
          point(axis, [-1, s, t], m),
          point(axis, [1, s, t], m),
          point(axis, [1, s, t], n),
          point(axis, [-1, s, t], n),
        ]);
        if (axis === 0)
          for (const u of SIDES) faces.push([0, 1, 2].map((face) => point(0, [s, t, u], face)));
      }
    }
  return faceted(faces).translate(x, y, z);
}

function tube(
  a: Vector3,
  b: Vector3,
  r: number,
  segments: number,
  endR = r,
  open = false,
): BufferGeometry {
  const axis = b.clone().sub(a),
    length = axis.length();
  return new CylinderGeometry(endR, r, length, segments, 1, open)
    .applyQuaternion(new Quaternion().setFromUnitVectors(AXIS_Y, axis.divideScalar(length)))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
const rod = (a: Vector3, b: Vector3, r: number, segments = 6): BufferGeometry =>
  tube(a, b, r, segments, r, true);
const bolt = (p: Vector3, out: Vector3): BufferGeometry =>
  tube(p, p.clone().addScaledVector(out, 0.005), 0.005, 6);

/** Planar four-sided plate of thickness `t`. */
function panel(a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number): BufferGeometry {
  const n = b
    .clone()
    .sub(a)
    .cross(d.clone().sub(a))
    .setLength(t / 2);
  const up = (p: Vector3): Vector3 => p.clone().add(n),
    down = (p: Vector3): Vector3 => p.clone().sub(n);
  const edge = (p: Vector3, q: Vector3): Vector3[] => [up(p), up(q), down(q), down(p)];
  return faceted([
    [a, b, c, d].map(up),
    [a, b, c, d].map(down),
    edge(a, b),
    edge(b, c),
    edge(c, d),
    edge(d, a),
  ]);
}

/** XZ outline extruded between two Y values. */
const prism = (outline: readonly (readonly [number, number])[], y0: number, y1: number): BufferGeometry =>
  new ExtrudeGeometry(new Shape(outline.map(([x, z]) => new Vector2(x, z))), {
    depth: y1 - y0,
    bevelEnabled: false,
  })
    .rotateX(Math.PI / 2)
    .translate(0, y1, 0);

function gear(
  teeth: number,
  root: number,
  tip: number,
  first: number,
  y0: number,
  y1: number,
): BufferGeometry {
  const profile = [
    [-0.3, root],
    [-0.16, tip],
    [0.16, tip],
    [0.3, root],
  ] as const;
  const outline: [number, number][] = [];
  for (let k = 0; k < teeth; k++)
    for (const [offset, r] of profile) {
      const angle = first + ((k + offset) * TAU) / teeth;
      outline.push([r * Math.sin(angle), r * Math.cos(angle)]);
    }
  return prism(outline, y0, y1);
}

function buildConveyor({ paint, steel, dark }: Shell): void {
  const inclined = (g: BufferGeometry, s: number, y: number, h: number): BufferGeometry => {
    const p = belt(s, y, h);
    return g.rotateY(-SLOPE).translate(p.x, p.y, p.z);
  };
  const lip = belt(0.135, 0, 0.135),
    rail = TRACK_R + 0.045;
  for (const side of SIDES) {
    const out = v(0, side, 0),
      cheek = CY + side * 0.184;
    paint.add(
      OFF_WHITE,
      inclined(bevelBox(RUN + 0.06, 0.012, 0.05), RUN / 2, side * 0.165, 0),
      prism(
        [
          [-0.487, 0],
          [-0.255, 0],
          [-0.255, 0.15],
          [lip.x, lip.z],
          [-0.487, 0.224],
        ],
        cheek - 0.005,
        cheek + 0.005,
      ),
    );
    paint.add(AMBER, inclined(box(RUN * 0.6, 0.003, 0.005), RUN * 0.6, side * 0.172, 0.013));
    dark.add(
      GRAPHITE,
      inclined(bevelBox(0.056, 0.02, 0.056), RUN, side * 0.182, 0),
      tube(v(TAIL_X, CY + side * 0.189, TAIL_Z), v(TAIL_X, CY + side * 0.2, TAIL_Z), 0.03, 16),
    );
    steel.add(STEEL, rod(belt(0.16, side * 0.158, rail), belt(RUN - 0.02, side * 0.158, rail), 0.004));
    for (let k = 0; k < 5; k++) {
      const s = 0.17 + k * 0.11;
      steel.add(WORN, rod(belt(s, side * 0.158, 0.02), belt(s, side * 0.158, rail), 0.003, 5));
      steel.add(STEEL, bolt(belt(s + 0.03, side * 0.171, -0.008), out));
    }
    for (const dx of [-0.015, 0.015])
      for (const dz of [-0.015, 0.015]) {
        steel.add(STEEL, bolt(v(TAIL_X + dx, CY + side * 0.198, TAIL_Z + dz), out));
      }
    for (const s of [0.24, 0.5]) {
      // trestle leg, shoe and cross brace
      const top = belt(s, side * 0.165, -0.02);
      paint.add(OFF_WHITE, rod(top, v(top.x, CY + side * 0.19, 0.012), 0.012, 8));
      dark.add(GRAPHITE, box(0.05, 0.046, 0.012, top.x, CY + side * 0.19, 0.006));
      steel.add(
        WORN,
        rod(v(top.x, CY - side * 0.185, 0.03), v(top.x, CY + side * 0.17, top.z - 0.13), 0.005),
      );
    }
  }
  for (const s of [0.2, 0.34, 0.48, 0.58])
    dark.add(GRAPHITE, rod(belt(s, -0.16, 0), belt(s, 0.16, 0), 0.007, 8));
  // Tail boot: back wall, hood, stiffeners and the rubber curtain hiding where ore resurfaces.
  paint.add(
    OFF_WHITE,
    box(0.01, 0.366, 0.222, -0.482, CY, 0.111),
    panel(
      v(-0.487, CY - 0.189, 0.224),
      v(-0.487, CY + 0.189, 0.224),
      v(lip.x, CY + 0.189, lip.z),
      v(lip.x, CY - 0.189, lip.z),
      0.01,
    ),
  );
  paint.add(AMBER, inclined(box(0.006, 0.38, 0.014), 0.138, 0, 0.135));
  for (const y of [-0.12, 0, 0.12]) paint.add(OFF_WHITE, inclined(box(0.12, 0.01, 0.01), 0.065, y, 0.144));
  for (let k = 0; k < 7; k++)
    dark.add(RUBBER, inclined(box(0.004, 0.044, 0.026), 0.133, (k - 3) * 0.048, 0.119));
  for (let k = 0; k < 5; k++) dark.add(GRAPHITE, box(0.005, 0.24, 0.008, -0.488, CY, 0.06 + k * 0.024));
}

/** Wear plate with half-round riffles running from edge a-b to edge d-c. */
function riffled(steel: Batch, a: Vector3, b: Vector3, c: Vector3, d: Vector3, count: number): void {
  steel.add(WORN, panel(a, b, c, d, 0.006));
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    steel.add(STEEL, rod(a.clone().lerp(b, t), d.clone().lerp(c, t), 0.007, 5));
  }
}

function buildCrusher({ paint, steel, dark }: Shell): void {
  for (const side of SIDES) {
    const y = (offset: number): number => CY + side * offset;
    paint.add(
      OFF_WHITE,
      bevelBox(0.375, 0.014, 0.44, 0.2675, y(0.165), 0.22),
      bevelBox(0.38, 0.022, 0.022, 0.29, y(0.217), 0.665),
      panel(
        v(0.1, y(0.165), 0.44),
        v(0.455, y(0.165), 0.44),
        v(0.488, y(0.215), 0.66),
        v(0.1, y(0.215), 0.66),
        0.01,
      ),
    );
    paint.add(AMBER, box(0.35, 0.003, 0.006, 0.29, y(0.229), 0.665));
    riffled(
      steel,
      v(0.17, y(0.1628), 0.47),
      v(0.44, y(0.1628), 0.47),
      v(0.44, y(0.1992), 0.63),
      v(0.17, y(0.1992), 0.63),
      9,
    );
    steel.add(WORN, box(0.4, 0.02, 0.014, 0.27, y(0.18), 0.007));
    for (const x of [ROLL_LEFT, ROLL_RIGHT])
      dark.add(GRAPHITE, tube(v(x, y(0.17), ROLL_Z), v(x, y(0.184), ROLL_Z), 0.034, 14));
  }
  paint.add(
    OFF_WHITE,
    bevelBox(0.014, 0.33, 0.436, 0.452, CY, 0.218),
    box(0.01, 0.316, 0.43, 0.087, CY, 0.215),
    bevelBox(0.022, 0.456, 0.022, 0.485, CY, 0.666),
    panel(
      v(0.455, CY - 0.165, 0.44),
      v(0.455, CY + 0.165, 0.44),
      v(0.488, CY + 0.215, 0.66),
      v(0.488, CY - 0.215, 0.66),
      0.01,
    ),
  );
  dark.add(RUBBER, box(0.35, 0.314, 0.01, 0.268, CY, 0.24));
  // Calibrated breaker plate above the outlet roller, its shim bolts, and the spill lip under the head sprocket.
  riffled(
    steel,
    v(0.412, CY - 0.16, 0.475),
    v(0.412, CY + 0.16, 0.475),
    v(0.472, CY + 0.18, 0.58),
    v(0.472, CY - 0.18, 0.58),
    13,
  );
  for (let k = -2; k <= 2; k++) steel.add(STEEL, bolt(v(0.468, CY + k * 0.085, 0.605), v(-1, 0, 0)));
  steel.add(
    WORN,
    panel(
      v(0.09, CY - 0.155, 0.436),
      v(0.09, CY + 0.155, 0.436),
      v(0.116, CY + 0.155, 0.474),
      v(0.116, CY - 0.155, 0.474),
      0.005,
    ),
  );
  for (let k = 0; k < 4; k++) {
    paint.add(OFF_WHITE, box(0.016, 0.012, 0.36, 0.466, CY + (k - 1.5) * 0.09, 0.21));
    dark.add(GRAPHITE, box(0.004, 0.22, 0.008, 0.46, CY, 0.09 + k * 0.022));
  }
  // Front (-Y): service hatch, and the tray under the open timing gears.
  const front = CY - 0.172;
  dark.add(RUBBER, box(0.21, 0.004, 0.16, 0.265, front - 0.001, 0.14));
  paint.add(
    OFF_WHITE,
    bevelBox(0.196, 0.012, 0.146, 0.265, front - 0.005, 0.14),
    bevelBox(0.32, 0.052, 0.014, 0.265, CY - 0.198, 0.285),
  );
  paint.add(AMBER, box(0.31, 0.003, 0.006, 0.265, CY - 0.225, 0.285));
  steel.add(STEEL, rod(v(0.225, front - 0.018, 0.185), v(0.305, front - 0.018, 0.185), 0.004));
  for (const sx of SIDES) {
    dark.add(GRAPHITE, box(0.01, 0.04, 0.04, 0.265 + sx * 0.13, CY - 0.19, 0.259));
    for (const sz of SIDES)
      steel.add(STEEL, bolt(v(0.265 + sx * 0.085, front - 0.01, 0.14 + sz * 0.06), v(0, -1, 0)));
  }
  // Back (+Y): reducer and finned motor on the outlet roller shaft.
  const disc = (from: number, to: number, r: number): BufferGeometry =>
    tube(v(ROLL_RIGHT, CY + from, ROLL_Z), v(ROLL_RIGHT, CY + to, ROLL_Z), r, 16);
  paint.add(
    OFF_WHITE,
    bevelBox(0.11, 0.04, 0.11, ROLL_RIGHT, CY + 0.2, ROLL_Z),
    disc(0.29, 0.306, 0.046),
    box(0.05, 0.05, 0.35, ROLL_RIGHT, CY + 0.215, 0.175),
  );
  dark.add(GRAPHITE, disc(0.215, 0.292, 0.043));
  for (let k = 0; k < 5; k++) dark.add(GRAPHITE, disc(0.227 + k * 0.013, 0.232 + k * 0.013, 0.051));
}

function buildServices({ paint, steel, dark }: Shell): void {
  // Service stair beside the belt, its landing and a thin amber handrail.
  const flight = (s: number, y: number, rise = 0): Vector3 => belt(s, y, -0.06).add(v(0, 0, rise));
  const newel = v(0.15, CY + 0.274, 0.66),
    bend = flight(0.54, 0.277, 0.15);
  for (const y of [0.207, 0.277]) steel.add(WORN, rod(flight(-0.1, y), flight(0.6, y), 0.006));
  for (let k = 0; k < 12; k++) {
    const p = flight(-0.09 + k * 0.059, 0.242);
    steel.add(STEEL, box(0.044, 0.068, 0.005, p.x, p.y, p.z));
  }
  for (const s of [0, 0.18, 0.36, 0.54])
    steel.add(WORN, rod(flight(s, 0.277), flight(s, 0.277, 0.15), 0.004, 5));
  steel.add(
    STEEL,
    box(0.1, 0.074, 0.008, 0.115, CY + 0.242, 0.512),
    rod(v(newel.x, newel.y, 0.004), newel, 0.006),
  );
  paint.add(
    AMBER,
    box(0.003, 0.074, 0.012, 0.166, CY + 0.242, 0.512),
    rod(flight(0, 0.277, 0.15), bend, 0.005),
    rod(bend, newel, 0.005),
  );

  // Dust extraction cyclone: the reason only a fine puff escapes the hopper. Its mast carries the beacon.
  const cx = 0.2,
    cy = 0.35;
  const drum = (
    z0: number,
    z1: number,
    r0: number,
    r1: number,
    segments: number,
    open = false,
  ): BufferGeometry => tube(v(cx, cy, z0), v(cx, cy, z1), r0, segments, r1, open);
  paint.add(
    OFF_WHITE,
    drum(0.42, 0.78, 0.085, 0.085, 28, true),
    drum(0.78, 0.83, 0.085, 0.036, 28, true),
    drum(0.22, 0.42, 0.03, 0.085, 28, true),
    drum(0.9, 0.93, 0.05, 0.008, 16),
  );
  dark.add(
    GRAPHITE,
    drum(0, 0.23, 0.03, 0.03, 14),
    tube(v(cx, 0.45, 0.955), v(cx, 0.45, 0.972), 0.024, 14),
  );
  steel.add(
    STEEL,
    drum(0.82, 0.905, 0.032, 0.032, 16),
    rod(v(cx, 0.45, 0.5), v(cx, 0.45, 0.957), 0.007, 8),
  );
  for (const z of [0.415, 0.6, 0.775]) steel.add(WORN, drum(z, z + 0.01, 0.091, 0.091, 28));
  for (const z of [0.54, 0.74]) dark.add(GRAPHITE, box(0.02, 0.03, 0.012, cx, 0.442, z));
  for (const sx of SIDES)
    for (const sy of SIDES) {
      const foot = v(cx + sx * 0.068, cy + sy * 0.068, 0.01);
      dark.add(
        GRAPHITE,
        rod(v(cx + sx * 0.057, cy + sy * 0.057, 0.42), foot, 0.007),
        box(0.03, 0.03, 0.01, foot.x, foot.y, 0.005),
      );
    }
  const inlet = v(0.29, 0.118, 0.59),
    outlet = v(0.225, 0.3, 0.72);
  paint.add(OFF_WHITE, rod(inlet, outlet, 0.028, 16));
  for (const t of [0.12, 0.6])
    steel.add(WORN, tube(inlet.clone().lerp(outlet, t), inlet.clone().lerp(outlet, t + 0.045), 0.035, 16));
  for (const y of [cy - 0.02, cy + 0.02])
    steel.add(WORN, rod(v(0.303, y, 0.004), v(0.303, y, 0.82), 0.004, 5));
  for (let k = 0; k < 12; k++)
    steel.add(
      STEEL,
      rod(v(0.303, cy - 0.02, 0.05 + k * 0.064), v(0.303, cy + 0.02, 0.05 + k * 0.064), 0.003, 5),
    );

  // Switchgear cabinet and its conduit.
  dark.add(GRAPHITE, box(0.18, 0.12, 0.02, -0.13, 0.37, 0.01));
  dark.add(
    RUBBER,
    box(0.003, 0.004, 0.21, -0.13, 0.314, 0.145),
    rod(v(-0.05, 0.36, 0.03), v(0.33, 0.18, 0.03), 0.008, 8),
  );
  paint.add(OFF_WHITE, bevelBox(0.17, 0.11, 0.25, -0.13, 0.37, 0.145));
  paint.add(AMBER, box(0.15, 0.003, 0.005, -0.13, 0.3145, 0.245));
  steel.add(STEEL, rod(v(-0.118, 0.308, 0.12), v(-0.118, 0.308, 0.17), 0.003));
  for (let k = 0; k < 5; k++) {
    dark.add(
      GRAPHITE,
      box(0.004, 0.07, 0.007, -0.216, 0.37, 0.17 + k * 0.016),
      box(0.012, 0.08, 0.024, -0.186 + k * 0.028, 0.37, 0.28),
    );
  }
  // Compressed-air receiver on saddles.
  const tank = (x0: number, x1: number, r0: number, r1: number): BufferGeometry =>
    tube(v(x0, 0.37, 0.09), v(x1, 0.37, 0.09), r0, 20, r1);
  paint.add(
    OFF_WHITE,
    tank(-0.435, -0.285, 0.055, 0.055),
    tank(-0.455, -0.435, 0.032, 0.055),
    tank(-0.285, -0.265, 0.055, 0.032),
  );
  for (const x of [-0.405, -0.325]) {
    steel.add(WORN, tank(x, x + 0.01, 0.058, 0.058));
    dark.add(GRAPHITE, box(0.02, 0.09, 0.045, x + 0.005, 0.37, 0.0225));
  }
  // Hydraulic pack and accumulators feeding the roller gap adjusters.
  paint.add(OFF_WHITE, bevelBox(0.2, 0.1, 0.11, -0.15, -0.385, 0.075));
  dark.add(GRAPHITE, tube(v(-0.21, -0.385, 0.155), v(-0.11, -0.385, 0.155), 0.027, 14));
  for (const y of [-0.42, -0.35]) dark.add(GRAPHITE, box(0.22, 0.016, 0.02, -0.15, y, 0.01));
  for (let k = 0; k < 3; k++) {
    const x = k * 0.052,
      z = 0.05 + k * 0.014;
    dark.add(GRAPHITE, tube(v(x, -0.385, 0), v(x, -0.385, 0.18), 0.02, 14));
    paint.add(AMBER, rod(v(x, -0.385, 0.14), v(x, -0.385, 0.15), 0.0208, 14));
    steel.add(
      STEEL,
      tube(v(x, -0.385, 0.18), v(x, -0.385, 0.2), 0.016, 10, 0.006),
      rod(v(x, -0.37, z), v(0.12 + k * 0.02, CY - 0.17, z), 0.004),
    );
  }
}

function buildSlat(batch: Batch): void {
  batch.add(STEEL, box(PITCH * 0.92, 0.27, 0.006, 0, 0, 0.011));
  batch.add(WORN, box(0.007, 0.26, 0.012, -0.013, 0, 0.019));
  for (const side of SIDES) {
    batch.add(WORN, box(PITCH * 0.95, 0.005, 0.013, 0, side * 0.1435, 0));
    batch.add(STEEL, tube(v(PITCH / 2, side * 0.128, 0), v(PITCH / 2, side * 0.142, 0), 0.007, 6));
  }
}

function buildSprocket(batch: Batch): void {
  for (const y of [-0.135, 0.135])
    batch.add(WORN, gear(SPROCKET_TEETH, TRACK_R - 0.011, TRACK_R + 0.004, 0, y - 0.004, y + 0.004));
  for (const y of [-0.206, 0.206]) batch.add(STEEL, box(0.018, 0.004, 0.005, 0, y, 0));
  batch.add(
    WORN,
    tube(v(0, -0.13, 0), v(0, 0.13, 0), 0.034, 12),
    tube(v(0, -0.205, 0), v(0, 0.205, 0), 0.011, 8),
  );
}

function buildRoller(batch: Batch): void {
  batch.add(
    WORN,
    tube(v(0, -0.15, 0), v(0, 0.15, 0), ROLL_R, 18),
    gear(15, 0.077, 0.09, Math.PI / 2, -0.215, -0.195),
    box(0.022, 0.004, 0.006, 0, -0.236, 0),
  );
  batch.add(
    STEEL,
    tube(v(0, -0.235, 0), v(0, 0.18, 0), 0.014, 10),
    tube(v(0, -0.222, 0), v(0, -0.19, 0), 0.03, 12),
  );
  const low = ROLL_R - 0.004;
  const a = v(-0.013, -0.016, low),
    b = v(0.013, -0.016, low),
    c = v(0.013, 0.016, low),
    d = v(-0.013, 0.016, low);
  const e = v(-0.004, -0.011, ROLL_TIP),
    f = v(0.004, -0.011, ROLL_TIP),
    g = v(0.004, 0.011, ROLL_TIP),
    h = v(-0.004, 0.011, ROLL_TIP);
  for (let row = 0; row < 7; row++)
    for (let k = 0; k < 9; k++) {
      batch.add(
        STEEL,
        faceted([
          [e, f, g, h],
          [a, b, f, e],
          [b, c, g, f],
          [c, d, h, g],
          [d, a, e, h],
        ])
          .rotateY(Math.PI / 2 + ((k + (row % 2) / 2) * TAU) / 9)
          .translate(0, (row - 3) * 0.042, 0),
      );
    }
}

/** Unit pebble: a sphere cut by random planes, which reads as fractured rock rather than a noisy ball. */
function buildRock(batch: Batch, random: () => number): void {
  const cuts = Array.from({ length: 10 }, () => ({
    normal: v(random() - 0.5, random() - 0.5, random() - 0.4999).normalize(),
    depth: 0.64 + 0.26 * random(),
  }));
  const geometry = new IcosahedronGeometry(1, 1),
    position = geometry.getAttribute('position'),
    p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    const reach = cuts.reduce((r, cut) => Math.min(r, cut.depth / Math.max(1e-3, p.dot(cut.normal))), 1);
    position.setXYZ(i, p.x * reach, p.y * reach * 0.9, p.z * reach * 0.82);
  }
  geometry.computeVertexNormals();
  batch.add(WHITE, geometry);
}

export function createOreConveyor(seed: number): OreConveyor {
  const random = seeded(seed),
    between = (low: number, high: number): number => low + (high - low) * random();
  const group = new Group();
  group.name = 'ore-conveyor';
  const owned = new Set<{ dispose(): unknown }>(),
    movers: InstancedMesh[] = [];

  const surface = (roughness: number, metalness: number): MeshStandardMaterial =>
    new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness, metalness });
  const steelSurface = surface(0.36, 0.72),
    dustSurface = surface(1, 0),
    lampSurface = surface(0.24, 0);
  dustSurface.transparent = true;
  dustSurface.opacity = 0.24;
  dustSurface.depthWrite = false;
  lampSurface.emissive.set(0xff8a14);

  const mount = (
    mesh: Mesh<BufferGeometry, MeshStandardMaterial>,
    name: string,
    shadow: boolean,
  ): void => {
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = mesh.material !== dustSurface && mesh.material !== lampSurface;
    owned.add(mesh.geometry).add(mesh.material);
    group.add(mesh);
  };
  const moving = (
    name: string,
    count: number,
    shadow: boolean,
    material: MeshStandardMaterial,
    fill: (batch: Batch) => void,
  ): InstancedMesh => {
    const batch = createBatch(random);
    fill(batch);
    const mesh = new InstancedMesh(batch.build(), material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.boundingSphere = new Sphere(v(0, 0, 0.5), 0.9); // fixed: instances move but never leave the patch
    mount(mesh, name, shadow);
    owned.add(mesh);
    movers.push(mesh);
    return mesh;
  };

  const shell: Shell = {
    paint: createBatch(random, 0.3),
    steel: createBatch(random, 0.35),
    dark: createBatch(random, 0.15),
  };
  buildConveyor(shell);
  buildCrusher(shell);
  buildServices(shell);
  const lens = createBatch(random);
  lens.add(
    AMBER,
    rod(v(0.2, 0.45, 0.972), v(0.2, 0.45, 1.005), 0.019, 14),
    new SphereGeometry(0.019, 14, 4, 0, TAU, 0, Math.PI / 2)
      .rotateX(Math.PI / 2)
      .translate(0.2, 0.45, 1.005),
  );
  mount(new Mesh(shell.paint.build(), surface(0.42, 0.28)), 'ore-paint', true);
  mount(new Mesh(shell.steel.build(), steelSurface), 'ore-steel', true);
  mount(new Mesh(shell.dark.build(), surface(0.6, 0.4)), 'ore-graphite', true);
  mount(new Mesh(lens.build(), lampSurface), 'ore-beacon', false);
  const slats = moving('ore-chain', SLATS, true, steelSurface, buildSlat);
  const sprockets = moving('ore-sprockets', 2, false, steelSurface, buildSprocket);
  const rollers = moving('ore-rollers', 2, false, steelSurface, buildRoller);
  const chunks = moving('ore-chunks', ROCKS, true, surface(0.93, 0.04), (batch) =>
    buildRock(batch, random),
  );
  const dust = moving('ore-dust', PUFFS, false, dustSurface, (batch) =>
    batch.add(
      OFF_WHITE,
      new IcosahedronGeometry(0.7, 1),
      new IcosahedronGeometry(0.45, 1).translate(0.75, 0.25, 0.2),
      new IcosahedronGeometry(0.5, 1).translate(-0.5, -0.55, 0.35),
    ),
  );

  const tint = new Color();
  const rocks = Array.from({ length: ROCKS }, (_, i): Rock => {
    chunks.setColorAt(i, tint.setHSL(between(0.045, 0.085), between(0.08, 0.24), between(0.24, 0.42)));
    const slat = Math.floor((i * SLATS) / ROCKS),
      radius = between(0.014, 0.024);
    return {
      slat,
      radius,
      lift: 0.014 + 0.8 * radius,
      lead: between(0.002, 0.009),
      lane: (i % 2 === 0 ? 1 : -1) * between(0.024, 0.09),
      spin: between(0.8, 2.6),
      clock: 0,
      stage: slat * PITCH >= RELEASE ? 'buried' : 'ride',
      rest: new Quaternion(between(-1, 1), between(-1, 1), between(-1, 1), between(0.1, 1)).normalize(),
    };
  });
  const puffs = Array.from(
    { length: PUFFS },
    (): Puff => ({ age: PUFF_LIFE, y: CY, strength: 0, turn: between(0, TAU) }),
  );

  // Scratch objects and frame state. Loops use the stable callbacks below, so a frame allocates nothing.
  const matrix = new Matrix4(),
    place = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3();
  const track = { x: 0, z: 0, tilt: 0 };
  let travel = 0,
    sprocketAngle = 0,
    rollerAngle = 0,
    speed = 0,
    dt = 0,
    moved = 0;
  let airborne = 0,
    livePuffs = 0,
    nextPuff = 0,
    calm = false,
    disposed = false;
  let last: number | null = null;

  const put = (mesh: InstancedMesh, index: number, x: number, y: number, z: number, scale = 1): void => {
    mesh.setMatrixAt(index, matrix.compose(place.set(x, y, z), turn, size.setScalar(scale)));
  };
  const poseRock = (rock: Rock, index: number): void => {
    const s = rock.stage === 'ride' ? wrap(rock.slat * PITCH + travel, LOOP) : RELEASE;
    trackPose(s, track);
    let angle = track.tilt;
    let x = track.x + rock.lead * Math.cos(angle) + rock.lift * Math.sin(angle);
    let z = track.z - rock.lead * Math.sin(angle) + rock.lift * Math.cos(angle);
    const shown = clamp((s - 0.02) / 0.07, 0, 1); // grows only under the closed boot
    let scale = rock.radius * shown * shown * (3 - 2 * shown);
    const grip = ROLL_R + 0.008 + 0.8 * rock.radius;
    if (rock.stage === 'fall') {
      const q = clamp(rock.clock / FALL_TIME, 0, 1);
      angle += rock.spin * q;
      x += (ROLL_LEFT - x) * q;
      z += (ROLL_Z + grip - z) * (0.12 * q + 0.88 * q * q);
    } else if (rock.stage === 'crush') {
      const ride = Math.min(rock.clock, GRAB),
        pulled = clamp((rock.clock - GRAB) / PULL, 0, 1);
      angle += rock.spin + rock.clock;
      x = ROLL_LEFT + grip * Math.sin(ride);
      x += (NIP_X - x) * pulled;
      z = ROLL_Z + grip * Math.cos(ride) - 0.07 * pulled;
      scale *= 1 - pulled;
    } else if (rock.stage === 'buried') scale = 0;
    turn.setFromAxisAngle(AXIS_Y, angle).multiply(rock.rest);
    put(chunks, index, x, CY + rock.lane, z, scale);
  };
  const posePuff = (puff: Puff, index: number): void => {
    const q = puff.age / PUFF_LIFE,
      scale = q < 1 ? 0.02 * puff.strength * Math.sin(Math.PI * q) : 0;
    turn.setFromAxisAngle(AXIS_Y, puff.turn + q);
    put(dust, index, NIP_X, puff.y + 0.03 * q, ROLL_Z + 0.07 + 0.06 * q, scale);
  };
  const upload = (mesh: InstancedMesh): void => {
    mesh.instanceMatrix.needsUpdate = true;
  };
  const pose = (): void => {
    for (let i = 0; i < SLATS; i++) {
      trackPose(i * PITCH + travel, track);
      turn.setFromAxisAngle(AXIS_Y, track.tilt);
      put(slats, i, track.x, CY, track.z);
    }
    turn.setFromAxisAngle(AXIS_Y, sprocketAngle - SLOPE);
    put(sprockets, 0, TAIL_X, CY, TAIL_Z);
    put(sprockets, 1, HEAD_X, CY, HEAD_Z);
    turn.setFromAxisAngle(AXIS_Y, rollerAngle);
    put(rollers, 0, ROLL_LEFT, CY, ROLL_Z);
    turn.setFromAxisAngle(AXIS_Y, -rollerAngle);
    put(rollers, 1, ROLL_RIGHT, CY, ROLL_Z);
    rocks.forEach(poseRock);
    puffs.forEach(posePuff);
    dust.visible = livePuffs > 0;
    movers.forEach(upload);
  };

  const agePuff = (puff: Puff): void => {
    puff.age = Math.min(PUFF_LIFE, puff.age + dt);
    if (puff.age < PUFF_LIFE) livePuffs++;
  };
  const emit = (rock: Rock): void => {
    const puff = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % PUFFS;
    if (!puff) return;
    if (puff.age >= PUFF_LIFE) livePuffs++;
    puff.age = 0;
    puff.y = CY + rock.lane;
    puff.strength = 0.6 + 0.4 * speed;
  };
  /** Falling follows time and everything else follows the drive, so nothing hangs in the air after a stop. */
  const stepRock = (rock: Rock): void => {
    const s = wrap(rock.slat * PITCH + travel, LOOP),
      turned = moved * ROLL_RATIO;
    if (rock.stage === 'buried' && s < RELEASE) rock.stage = 'ride';
    if (rock.stage === 'ride' && s >= RELEASE) {
      rock.stage = 'fall';
      rock.clock = moved > 0 ? dt * Math.min(1, (s - RELEASE) / moved) : 0;
    } else if (rock.stage === 'fall') {
      rock.clock += dt;
      if (rock.clock >= FALL_TIME) {
        rock.stage = 'crush';
        rock.clock = turned * Math.min(1, (rock.clock - FALL_TIME) / dt);
      }
    } else if (rock.stage === 'crush') {
      const before = rock.clock;
      rock.clock += turned;
      if (before < GRAB && rock.clock >= GRAB) emit(rock);
      if (rock.clock >= GRAB + PULL) rock.stage = 'buried';
    }
    if (rock.stage === 'fall') airborne++;
  };
  /** Lands ore in flight and clears dust, giving reduced motion a plausible still image. */
  const settle = (): void => {
    speed = 0;
    airborne = 0;
    livePuffs = 0;
    for (const puff of puffs) puff.age = PUFF_LIFE;
    for (const rock of rocks)
      if (rock.stage === 'fall') {
        rock.stage = 'crush';
        rock.clock = 0;
      }
    pose();
  };
  /** The ramp is integrated in closed form: distance covered does not depend on how time is sliced into frames. */
  const advance = (target: number): void => {
    const decay = Math.exp(-DRIVE_RATE * dt);
    moved = Math.max(0, target * dt + ((speed - target) * (1 - decay)) / DRIVE_RATE) * BELT_SPEED;
    speed = target + (speed - target) * decay;
    if (target === 0 && speed < 0.004) speed = 0;
    if (moved === 0 && airborne === 0 && livePuffs === 0) return;
    travel = wrap(travel + moved, LOOP);
    sprocketAngle = wrap(sprocketAngle + moved / TRACK_R, TAU);
    rollerAngle = wrap(rollerAngle + moved * ROLL_RATIO, TAU);
    airborne = 0;
    livePuffs = 0;
    puffs.forEach(agePuff);
    rocks.forEach(stepRock);
    pose();
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const target = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
    dt = Number.isFinite(seconds) && last !== null ? clamp(seconds - last, 0, MAX_STEP) : 0;
    if (Number.isFinite(seconds)) last = seconds;
    if (reduced && !calm) settle();
    else if (!reduced && dt > 0) advance(target);
    calm = reduced;
    const pulse = reduced
      ? 1.2
      : 0.95 + 0.6 * Math.sin((TAU * ((last ?? 0) % BEACON_PERIOD)) / BEACON_PERIOD);
    lampSurface.emissiveIntensity = target === 0 && speed < 0.05 ? pulse : 0.03;
  };
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const resource of owned) resource.dispose();
  };

  lampSurface.emissiveIntensity = 1.2;
  pose();
  return { group, tick, dispose };
}
