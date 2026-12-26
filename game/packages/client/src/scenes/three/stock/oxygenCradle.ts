/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Oxygen cradle: the hero prop of a colony's oxygen store.
 *
 * A weathered titanium and brass rack holding three tall pale-blue bottles.
 * Each bottle is chained twice, carries a handwheel valve, a front manometer,
 * a relief valve, and feeds a shared header through a braided hose.
 *
 * LOCAL AXES (units belong to the parent group)
 *   +Y up, ground contact at Y = 0, highest solid point at Y = 1.32.
 *   +Z front: the manometers face +Z. +X is the viewer's right.
 *   Solids stay inside X/Z +-0.46. Vapour stays inside the same envelope.
 *
 * INTEGRATION
 *   const cradle = oxygenCradle(colonySeed);
 *   station.add(cradle.group);              // place, turn and scale the group
 *   cradle.tick(clock, fill, activity, reducedMotion);   // once per frame
 *   station.remove(cradle.group); cradle.dispose();
 *
 * STATUS INPUTS
 *   seconds   ABSOLUTE scene time in seconds, not a frame delta. Pausing it
 *             freezes the prop. A backwards or invalid clock is harmless.
 *   fill      0..1, read by all three needles (the bottles share one header).
 *             Clamped; a non-finite value keeps the last valid reading.
 *   activity  0..1, how hard the store works. Clamped; non-finite means idle.
 *             Relief valves only lift while it is above zero and there is gas.
 *   reduced   true gives a still pose that depends on fill and activity only.
 *
 * The first tick adopts its inputs directly, so nothing sweeps in on mount.
 * A canvas has no text alternative: the host must also expose fill and activity
 * in the DOM.
 *
 * OWNERSHIP
 *   The prop owns every mesh, geometry and material it creates, and nothing
 *   else. `dispose` detaches those meshes from `group` and frees them, once. It
 *   leaves the group's parent and anything the host added to the group alone.
 *
 * COST
 *   11 draws at most (10 while no vapour shows), one material each. Four meshes
 *   cast shadows. No textures, lights, shader patches or renderer changes. The
 *   metals look best with a scene environment map but do not require one.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

export interface OxygenCradle {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Point = readonly [number, number, number];
/** Radius and height pairs, revolved around +Y. */
type Profile = readonly (readonly [number, number])[];
type Random = () => number;
type Noise = (x: number, y: number, z: number) => number;
type Painter = (out: Color, x: number, y: number, z: number, wear: number) => void;

const TAU = Math.PI * 2;

// Layout ---------------------------------------------------------------------

const BOTTLE_X = [-0.275, 0, 0.275] as const;
const BOTTLE_COUNT = BOTTLE_X.length;
const BOTTLE_BASE_Y = 0.1;
const POST_X = 0.412;
const POST_Z = -0.185;
const FRONT_POST_Z = 0.17;
const HEADER_Y = 1.185;
const HEADER_Z = -0.16;
const OUTLET_Y = 1.06;

const DIAL_Y = 1.085;
const DIAL_CASE_Z = 0.055;
const DIAL_FACE_Z = DIAL_CASE_Z + 0.029;
const NEEDLE_Z = 0.0875;

const CHAIN_ROWS = [0.38, 0.79] as const;
const CHAIN_RADIUS = 0.1205;
const CHAIN_LEAD = 0.148;
const CHAIN_SAG = 0.018;
const LINK_RADIUS = 0.011;
const LINK_WIRE = 0.0033;
const LINK_STRETCH = 1.45;

const RELIEF_OFFSET_X = 0.085;
const RELIEF_PORT_Y = 1.072;
const RELIEF_NOZZLE = 0.034;
const RELIEF_DIRECTION: Point = [0.3404, 0.4205, 0.841];
const CAP_Y = 1.1;
const CAP_LIFT = 0.009;

// Behaviour ------------------------------------------------------------------

/** Beyond this the clock is not a plausible scene time. */
const MAX_CLOCK = 1e9;
/** Longer gaps are equivalent: everything has settled well before. */
const MAX_STEP = 60;
/** Activity ramps linearly, so vapour is gone 0.4 s after work stops. */
const WORK_RATE = 2.5;
const NEEDLE_DAMPING = 0.75;
/** Mechanical stops of the manometer, slightly outside the printed scale. */
const NEEDLE_MIN = -0.03;
const NEEDLE_MAX = 1.04;
/** Below this reading there is too little pressure to lift a relief valve. */
const PRESSURE_GATE = 0.05;

const PUFFS_PER_VALVE = 6;
const PUFF_COUNT = BOTTLE_COUNT * PUFFS_PER_VALVE;
const PUFF_ALPHA = 0.17;
const PUFF_SPACING = 0.2;
const VENT_SECONDS = 1.2;
const OPEN_SECONDS = 0.1;
const CLOSE_SECONDS = 0.22;
/** Moment of the relief cycle shown when motion is reduced. */
const STILL_MOMENT = 0.92;

// Small helpers --------------------------------------------------------------

function need<T>(list: ArrayLike<T>, index: number): T {
  const item = list[index];
  if (item === undefined) throw new RangeError(`oxygenCradle: missing item ${index}`);
  return item;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function smooth(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Rotation about +Z of a needle that points to +Y at rest; clockwise as it fills. */
function needleAngle(reading: number): number {
  return Math.PI * (0.75 - 1.5 * reading);
}

function seedBits(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const whole = Math.trunc(seed);
  const fraction = Math.trunc((seed - whole) * 0x7fffffff);
  return ((whole >>> 0) ^ Math.imul(fraction, 0x9e3779b1)) >>> 0;
}

function createRandom(bits: number): Random {
  let state = bits;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded value noise in 0..1. */
function createNoise(bits: number): Noise {
  const lattice = (x: number, y: number, z: number): number => {
    let hash =
      bits ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
    hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  };
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  return (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const tx = smooth(0, 1, x - ix);
    const ty = smooth(0, 1, y - iy);
    const tz = smooth(0, 1, z - iz);
    const layer = (k: number): number =>
      mix(
        mix(lattice(ix, iy, k), lattice(ix + 1, iy, k), tx),
        mix(lattice(ix, iy + 1, k), lattice(ix + 1, iy + 1, k), tx),
        ty,
      );
    return mix(layer(iz), layer(iz + 1), tz);
  };
}

// Construction-time geometry -------------------------------------------------

/** Raw triangles. `wear` marks exposed edges (0..1) for the painters. */
interface Shell {
  readonly positions: number[];
  readonly normals: number[];
  readonly wear: number[];
  readonly indices: number[];
}

function emptyShell(): Shell {
  return { positions: [], normals: [], wear: [], indices: [] };
}

function pushVertex(
  shell: Shell,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  wear: number,
): void {
  shell.positions.push(x, y, z);
  shell.normals.push(nx, ny, nz);
  shell.wear.push(wear);
}

/** Adds a flat convex polygon facing away from the origin, which must be inside the solid. */
function pushFacet(shell: Shell, corners: readonly Point[], wear: number): void {
  const [ax, ay, az] = need(corners, 0);
  const [bx, by, bz] = need(corners, 1);
  const [cx, cy, cz] = need(corners, 2);
  const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
  const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const length = Math.hypot(nx, ny, nz);
  if (length === 0) return;
  const outward = nx * ax + ny * ay + nz * az >= 0;
  const scale = (outward ? 1 : -1) / length;
  const first = shell.wear.length;
  for (const [x, y, z] of corners) {
    pushVertex(shell, x, y, z, nx * scale, ny * scale, nz * scale, wear);
  }
  for (let i = 1; i + 1 < corners.length; i += 1) {
    if (outward) shell.indices.push(first, first + i, first + i + 1);
    else shell.indices.push(first, first + i + 1, first + i);
  }
}

const SIGNS = [-1, 1] as const;

/** Box centred on the origin with real chamfers on every edge and corner. */
function block(width: number, height: number, depth: number, bevel: number): Shell {
  const shell = emptyShell();
  const hx = width / 2;
  const hy = height / 2;
  const hz = depth / 2;
  const ix = hx - bevel;
  const iy = hy - bevel;
  const iz = hz - bevel;
  const onX = (a: number, b: number, c: number): Point => [a * hx, b * iy, c * iz];
  const onY = (a: number, b: number, c: number): Point => [a * ix, b * hy, c * iz];
  const onZ = (a: number, b: number, c: number): Point => [a * ix, b * iy, c * hz];
  for (const s of SIGNS) {
    pushFacet(shell, [onX(s, -1, -1), onX(s, 1, -1), onX(s, 1, 1), onX(s, -1, 1)], 0);
    pushFacet(shell, [onY(-1, s, -1), onY(1, s, -1), onY(1, s, 1), onY(-1, s, 1)], 0);
    pushFacet(shell, [onZ(-1, -1, s), onZ(1, -1, s), onZ(1, 1, s), onZ(-1, 1, s)], 0);
    for (const t of SIGNS) {
      pushFacet(shell, [onX(s, t, -1), onX(s, t, 1), onY(s, t, 1), onY(s, t, -1)], 1);
      pushFacet(shell, [onX(s, -1, t), onX(s, 1, t), onZ(s, 1, t), onZ(s, -1, t)], 1);
      pushFacet(shell, [onY(-1, s, t), onY(1, s, t), onZ(1, s, t), onZ(-1, s, t)], 1);
      for (const q of SIGNS) pushFacet(shell, [onX(s, t, q), onY(s, t, q), onZ(s, t, q)], 1);
    }
  }
  return shell;
}

type Slope = readonly [number, number];

function spanNormal(profile: Profile, span: number): Slope {
  const [r0, y0] = need(profile, span);
  const [r1, y1] = need(profile, span + 1);
  const length = Math.hypot(r1 - r0, y1 - y0) || 1;
  return [(y1 - y0) / length, (r0 - r1) / length];
}

/** Averages two neighbouring span normals unless they meet at a hard edge. */
function softened(own: Slope, other: Slope): Slope {
  if (own[0] * other[0] + own[1] * other[1] < 0.766) return own;
  const x = own[0] + other[0];
  const y = own[1] + other[1];
  const length = Math.hypot(x, y);
  return [x / length, y / length];
}

/**
 * Revolves a profile around +Y. Going up the outside, inwards over the top and
 * down the inside keeps faces outward. `faceted` gives flat sides (hex nuts).
 */
function turned(profile: Profile, segments: number, faceted = false): Shell {
  const shell = emptyShell();
  const spans = profile.length - 1;
  const columns = faceted ? segments * 2 : segments + 1;
  const stride = faceted ? 2 : 1;
  for (let span = 0; span < spans; span += 1) {
    const [r0, y0] = need(profile, span);
    const [r1, y1] = need(profile, span + 1);
    const own = spanNormal(profile, span);
    const low = span > 0 ? softened(own, spanNormal(profile, span - 1)) : own;
    const high = span < spans - 1 ? softened(own, spanNormal(profile, span + 1)) : own;
    const wear = Math.min(1, 2 * Math.abs(own[0] * own[1]));
    const first = shell.wear.length;
    for (let column = 0; column < columns; column += 1) {
      const turn = ((faceted ? (column + 1) >> 1 : column) / segments) * TAU;
      const facing = ((faceted ? (column >> 1) + 0.5 : column) / segments) * TAU;
      const sx = Math.sin(turn);
      const cz = Math.cos(turn);
      const nx = Math.sin(facing);
      const nz = Math.cos(facing);
      pushVertex(shell, r0 * sx, y0, r0 * cz, low[0] * nx, low[1], low[0] * nz, wear);
      pushVertex(shell, r1 * sx, y1, r1 * cz, high[0] * nx, high[1], high[0] * nz, wear);
    }
    for (let column = 0; column + 1 < columns; column += stride) {
      const a = first + column * 2;
      if (r0 > 0) shell.indices.push(a, a + 2, a + 1);
      if (r1 > 0) shell.indices.push(a + 3, a + 1, a + 2);
    }
  }
  return shell;
}

/** Capped bar from Y 0 to `length`, with `stations` rings to carry weathering. */
function rod(
  radius: number,
  length: number,
  segments: number,
  stations = 1,
  faceted = false,
): Shell {
  const lip = Math.min(radius, length) * 0.2;
  const profile: [number, number][] = [
    [0, 0],
    [radius - lip, 0],
  ];
  for (let i = 0; i <= stations; i += 1) {
    profile.push([radius, lip + ((length - 2 * lip) * i) / stations]);
  }
  profile.push([radius - lip, length], [0, length]);
  return turned(profile, segments, faceted);
}

/** Woven sleeve: alternate vertices stand proud, which reads as crossed strands. */
function braidedHose(points: readonly Point[], radius: number, rings: number): Shell {
  const sides = 12;
  const shell = emptyShell();
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'centripetal',
  );
  const frames = curve.computeFrenetFrames(rings, false);
  const spot = new Vector3();
  for (let ring = 0; ring <= rings; ring += 1) {
    curve.getPointAt(ring / rings, spot);
    const normal = need(frames.normals, ring);
    const binormal = need(frames.binormals, ring);
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * TAU;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const nx = normal.x * c + binormal.x * s;
      const ny = normal.y * c + binormal.y * s;
      const nz = normal.z * c + binormal.z * s;
      const crown = (ring + side) % 2;
      const r = radius * (crown === 1 ? 1.05 : 0.95);
      pushVertex(shell, spot.x + nx * r, spot.y + ny * r, spot.z + nz * r, nx, ny, nz, crown);
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      const a = ring * sides + side;
      const b = a + sides;
      const c = (ring + 1) * sides + next;
      const d = ring * sides + next;
      shell.indices.push(a, d, b, d, c, b);
    }
  }
  return shell;
}

/** Irregular, flat-faced ice clump of roughly unit radius. */
function iceClump(noise: Noise, offset: number): Shell {
  const shell = emptyShell();
  const source = new IcosahedronGeometry(1, 1);
  const position = source.getAttribute('position');
  const corner = (index: number): Point => {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const swell = 0.76 + 0.46 * noise(x * 2.3 + offset, y * 2.3, z * 2.3);
    return [x * swell, y * swell, z * swell];
  };
  for (let i = 0; i + 2 < position.count; i += 3) {
    pushFacet(shell, [corner(i), corner(i + 1), corner(i + 2)], 0);
  }
  source.dispose();
  return shell;
}

/** Copies a Three primitive into a shell and frees the primitive. */
function absorbed(source: BufferGeometry): Shell {
  const shell = emptyShell();
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const index = source.getIndex();
  for (let i = 0; i < position.count; i += 1) {
    pushVertex(
      shell,
      position.getX(i),
      position.getY(i),
      position.getZ(i),
      normal.getX(i),
      normal.getY(i),
      normal.getZ(i),
      0,
    );
  }
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 1) shell.indices.push(index ? index.getX(i) : i);
  source.dispose();
  return shell;
}

function place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
  );
}

/** Merges shells sharing one material into one painted geometry. */
class Batch {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #colors: number[] = [];
  readonly #indices: number[] = [];

  add(shell: Shell, placement: Matrix4, painter: Painter): this {
    const first = this.#positions.length / 3;
    const point = new Vector3();
    const normal = new Vector3();
    const color = new Color();
    const normalMatrix = new Matrix3().getNormalMatrix(placement);
    for (let i = 0; i < shell.wear.length; i += 1) {
      const o = i * 3;
      point
        .set(need(shell.positions, o), need(shell.positions, o + 1), need(shell.positions, o + 2))
        .applyMatrix4(placement);
      normal
        .set(need(shell.normals, o), need(shell.normals, o + 1), need(shell.normals, o + 2))
        .applyMatrix3(normalMatrix)
        .normalize();
      painter(color, point.x, point.y, point.z, need(shell.wear, i));
      this.#positions.push(point.x, point.y, point.z);
      this.#normals.push(normal.x, normal.y, normal.z);
      this.#colors.push(clamp01(color.r), clamp01(color.g), clamp01(color.b));
    }
    for (const index of shell.indices) this.#indices.push(first + index);
    return this;
  }

  /** Adds a bar running between two points. */
  strut(
    from: Point,
    to: Point,
    radius: number,
    segments: number,
    painter: Painter,
    stations = 1,
    faceted = false,
  ): this {
    const start = new Vector3(from[0], from[1], from[2]);
    const direction = new Vector3(to[0], to[1], to[2]).sub(start);
    const length = direction.length();
    const placement = new Matrix4().compose(
      start,
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()),
      new Vector3(1, 1, 1),
    );
    return this.add(rod(radius, length, segments, stations, faceted), placement, painter);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    geometry.setIndex(this.#indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// Paint ----------------------------------------------------------------------

/** Metal with stains, floor grime and brighter rubbed edges. */
function weathered(noise: Noise, base: number, stain: number, amount: number): Painter {
  const clean = new Color(base);
  const stained = new Color(stain);
  return (out, x, y, z, wear) => {
    const blotch = noise(x * 5 + 17, y * 6, z * 5);
    const grain = noise(x * 23, y * 19 + 5, z * 23);
    const grime = 0.74 + 0.26 * smooth(0, 0.32, y);
    out
      .copy(clean)
      .lerp(stained, clamp01((blotch - 0.45) * 2.2) * amount * (1 - 0.7 * wear))
      .multiplyScalar((0.8 + 0.28 * grain) * grime * (1 + 0.3 * wear));
  };
}

function plain(hex: number): Painter {
  const color = new Color(hex);
  return (out, _x, _y, _z, wear) => {
    out.copy(color).multiplyScalar(1 + 0.25 * wear);
  };
}

/** Pale-blue enamel, off-white shoulder, one dark band, scuffs near the socket. */
function bottleEnamel(noise: Noise, shade: number): Painter {
  const body = new Color(0xa6cbde);
  const shoulder = new Color(0xdce7e8);
  const band = new Color(0x3d7593);
  const metal = new Color(0x7d878c);
  return (out, x, y, z) => {
    const height = y - BOTTLE_BASE_Y;
    if (height > 0.732) out.copy(shoulder);
    else if (height > 0.522 && height < 0.558) out.copy(band);
    else out.copy(body);
    const scuff = clamp01((noise(x * 13, y * 9, z * 13 + 3) - 0.66) * 2.4);
    const foot = 0.45 * (1 - smooth(0.05, 0.2, height));
    out.lerp(metal, clamp01(scuff * 0.5 + foot));
    out.multiplyScalar(shade * (0.9 + 0.14 * noise(x * 6, y * 3, z * 6)));
  };
}

function braid(noise: Noise): Painter {
  const valley = new Color(0x394247);
  const strand = new Color(0xa3acaf);
  return (out, x, y, z, wear) => {
    out.copy(valley).lerp(strand, wear);
    out.multiplyScalar(0.82 + 0.26 * noise(x * 15, y * 15, z * 15));
  };
}

function ice(noise: Noise): Painter {
  const color = new Color(0xe2eef3);
  return (out, x, y, z) => {
    out.copy(color).multiplyScalar(0.84 + 0.16 * noise(x * 60, y * 60, z * 60));
  };
}

// Parts ----------------------------------------------------------------------

function buildTitanium(paint: Painter): BufferGeometry {
  const batch = new Batch()
    .add(block(0.88, 0.065, 0.48, 0.012), place(0, 0.0625, 0), paint)
    .add(block(0.8, 0.014, 0.4, 0.004), place(0, 0.098, 0), paint)
    .add(block(0.9, 0.05, 0.056, 0.01), place(0, 1.245, POST_Z), paint);
  for (const side of SIGNS) {
    const x = side * POST_X;
    batch
      .strut([x, 0.09, POST_Z], [x, 1.235, POST_Z], 0.0275, 8, paint, 14, true)
      .add(block(0.07, 0.07, 0.07, 0.014), place(x, 0.125, POST_Z), paint)
      .strut([x, 0.09, FRONT_POST_Z], [x, 0.3, FRONT_POST_Z], 0.02, 8, paint, 3, true)
      .add(block(0.028, 0.075, 0.02, 0.004), place(side * 0.1375, 1.205, -0.172), paint);
  }
  for (const y of CHAIN_ROWS) {
    batch.add(block(0.8, 0.036, 0.03, 0.006), place(0, y, HEADER_Z), paint);
  }
  return batch.build();
}

const SOCKET: Profile = [
  [0.13, 0.092],
  [0.13, 0.158],
  [0.126, 0.166],
  [0.115, 0.166],
  [0.111, 0.16],
  [0.111, 0.1],
];
const KNOB: Profile = [
  [0, 0],
  [0.023, 0],
  [0.025, 0.004],
  [0.025, 0.011],
  [0.015, 0.021],
  [0, 0.024],
];
const DIAL_CASE: Profile = [
  [0, 0],
  [0.046, 0],
  [0.054, 0.007],
  [0.056, 0.012],
  [0.056, 0.033],
  [0.053, 0.037],
  [0.0505, 0.036],
  [0.0495, 0.028],
];

function buildBrass(paint: Painter, random: Random): BufferGeometry {
  const batch = new Batch()
    .strut(
      [-POST_X, 0.275, FRONT_POST_Z],
      [POST_X, 0.275, FRONT_POST_Z],
      0.013,
      10,
      paint,
      12,
    )
    .strut([-0.386, HEADER_Y, HEADER_Z], [0.386, HEADER_Y, HEADER_Z], 0.021, 14, paint, 12)
    // Lifting handle: its crown is the highest point of the prop, Y = 1.32.
    .add(absorbed(new TorusGeometry(0.045, 0.012, 8, 14, Math.PI)), place(0, 1.263, POST_Z), paint)
    .add(turned(KNOB, 14), place(-POST_X, 0.298, FRONT_POST_Z), paint)
    // Main distribution coupling, front right.
    .strut([POST_X, 0.296, FRONT_POST_Z], [POST_X, 0.326, FRONT_POST_Z], 0.024, 6, paint, 1, true)
    .strut([POST_X, 0.32, FRONT_POST_Z], [POST_X, 0.36, FRONT_POST_Z], 0.019, 12, paint)
    .strut([0.355, 1.125, HEADER_Z], [0.355, 1.175, HEADER_Z], 0.018, 12, paint);
  for (const side of SIGNS) {
    const x = side * POST_X;
    batch
      .strut([x, 0.275, FRONT_POST_Z], [x, 0.275, POST_Z], 0.011, 10, paint, 5)
      .add(turned(KNOB, 14), place(x, 1.267, POST_Z), paint)
      .strut(
        [side * 0.362, HEADER_Y, HEADER_Z],
        [side * 0.38, HEADER_Y, HEADER_Z],
        0.027,
        6,
        paint,
        1,
        true,
      );
  }

  for (const x of BOTTLE_X) {
    batch.add(turned(SOCKET, 28), place(x, 0, 0), paint);

    // Valve column: neck nut, hex body, spindle and handwheel.
    const wheelTurn = random() * Math.PI;
    batch
      .strut([x, 1.01, 0], [x, 1.036, 0], 0.042, 6, paint, 1, true)
      .strut([x, 1.03, 0], [x, 1.125, 0], 0.028, 6, paint, 2, true)
      .strut([x, 1.12, 0], [x, 1.18, 0], 0.01, 10, paint)
      .add(absorbed(new TorusGeometry(0.04, 0.0065, 7, 20)), place(x, 1.168, 0, Math.PI / 2), paint);
    for (const quarter of [0, Math.PI / 2]) {
      const dx = Math.cos(wheelTurn + quarter) * 0.039;
      const dz = Math.sin(wheelTurn + quarter) * 0.039;
      batch.strut([x - dx, 1.168, -dz], [x + dx, 1.168, dz], 0.0042, 6, paint);
    }

    // Hose outlet, viewer's left, and its socket under the header.
    batch
      .strut([x - 0.02, OUTLET_Y, 0], [x - 0.064, OUTLET_Y, 0], 0.012, 10, paint)
      .strut([x - 0.03, OUTLET_Y, 0], [x - 0.046, OUTLET_Y, 0], 0.018, 6, paint, 1, true)
      .strut([x - 0.05, OUTLET_Y, 0], [x - 0.073, OUTLET_Y, 0], 0.0145, 12, paint)
      .strut([x - 0.08, 1.135, HEADER_Z], [x - 0.08, 1.172, HEADER_Z], 0.0145, 12, paint);

    // Manometer, facing +Z.
    batch
      .strut([x, DIAL_Y, 0.015], [x, DIAL_Y, 0.062], 0.011, 10, paint)
      .add(turned(DIAL_CASE, 28), place(x, DIAL_Y, DIAL_CASE_Z, Math.PI / 2), paint);

    // Relief valve, viewer's right.
    const rx = x + RELIEF_OFFSET_X;
    const outlet = reliefOutlet(x);
    batch
      .strut([x + 0.02, OUTLET_Y, 0], [rx, OUTLET_Y, 0], 0.009, 10, paint)
      .strut([rx, 1.035, 0], [rx, CAP_Y, 0], 0.0135, 12, paint)
      .strut([rx, 1.028, 0], [rx, 1.044, 0], 0.017, 6, paint, 1, true)
      .strut([rx, RELIEF_PORT_Y, 0], outlet, 0.0075, 10, paint);

    batch.add(block(0.066, 0.044, 0.012, 0.003), place(x, 0.52, 0.1075), paint);
    for (const y of CHAIN_ROWS) {
      for (const side of SIGNS) {
        batch.add(
          absorbed(new TorusGeometry(0.011, 0.0035, 6, 10)),
          place(x + side * CHAIN_RADIUS, y, -CHAIN_LEAD, 0, Math.PI / 2),
          paint,
        );
      }
    }
  }
  return batch.build();
}

function reliefOutlet(bottleX: number): Point {
  const [dx, dy, dz] = RELIEF_DIRECTION;
  return [
    bottleX + RELIEF_OFFSET_X + dx * RELIEF_NOZZLE,
    RELIEF_PORT_Y + dy * RELIEF_NOZZLE,
    dz * RELIEF_NOZZLE,
  ];
}

/** Extra stations on the straight wall give the paint bands crisp borders. */
const BOTTLE: Profile = [
  [0, 0.014],
  [0.07, 0.01],
  [0.092, 0],
  [0.102, 0.008],
  [0.108, 0.026],
  [0.108, 0.1],
  [0.108, 0.17],
  [0.108, 0.24],
  [0.108, 0.31],
  [0.108, 0.38],
  [0.108, 0.45],
  [0.108, 0.52],
  [0.108, 0.524],
  [0.108, 0.556],
  [0.108, 0.56],
  [0.108, 0.62],
  [0.108, 0.68],
  [0.108, 0.73],
  [0.108, 0.734],
  [0.1065, 0.765],
  [0.1015, 0.8],
  [0.092, 0.834],
  [0.078, 0.864],
  [0.06, 0.888],
  [0.045, 0.903],
  [0.037, 0.916],
  [0.0345, 0.93],
];

function buildBottles(noise: Noise, random: Random): BufferGeometry {
  const batch = new Batch();
  for (const x of BOTTLE_X) {
    const paint = bottleEnamel(noise, 0.94 + random() * 0.08);
    batch.add(turned(BOTTLE, 28), place(x, BOTTLE_BASE_Y, 0), paint);
  }
  return batch.build();
}

function buildRubber(paint: Painter): BufferGeometry {
  const batch = new Batch();
  const foot: Profile = [
    [0, 0],
    [0.036, 0],
    [0.04, 0.006],
    [0.034, 0.034],
    [0, 0.034],
  ];
  for (const sx of SIGNS) {
    for (const sz of SIGNS) batch.add(turned(foot, 16), place(sx * 0.37, 0, sz * 0.18), paint);
  }
  BOTTLE_X.forEach((x, bottle) => {
    for (const y of CHAIN_ROWS) {
      batch.add(block(0.07, 0.05, 0.044, 0.008), place(x, y, -0.125), paint);
    }
    batch.add(block(0.13, 0.018, 0.008, 0.002), place(x, 0.0625, 0.2405), paint);
    // One, two or three studs number the bottles without any lettering.
    for (let stud = 0; stud <= bottle; stud += 1) {
      const offset = (stud - bottle / 2) * 0.016;
      batch.strut([x + offset, 0.52, 0.112], [x + offset, 0.52, 0.1165], 0.0048, 8, paint);
    }
  });
  return batch.build();
}

function buildHoses(paint: Painter): BufferGeometry {
  const batch = new Batch();
  const here = new Matrix4();
  for (const x of BOTTLE_X) {
    batch.add(
      braidedHose(
        [
          [x - 0.058, OUTLET_Y, 0],
          [x - 0.092, OUTLET_Y + 0.001, -0.002],
          [x - 0.12, 1.022, -0.045],
          [x - 0.11, 1.002, -0.1],
          [x - 0.085, 1.06, -0.15],
          [x - 0.08, 1.15, HEADER_Z],
        ],
        0.0105,
        54,
      ),
      here,
      paint,
    );
  }
  batch.add(
    braidedHose(
      [
        [0.355, 1.145, HEADER_Z],
        [0.364, 1.07, -0.145],
        [0.425, 0.93, -0.05],
        [0.437, 0.75, 0.03],
        [0.435, 0.55, 0.1],
        [0.414, 0.41, 0.165],
        [POST_X, 0.335, FRONT_POST_Z],
      ],
      0.0145,
      124,
    ),
    here,
    paint,
  );
  return batch.build();
}

function buildDials(): BufferGeometry {
  const batch = new Batch();
  const enamel = plain(0xe4dfcd);
  const ink = plain(0x1f2528);
  const warning = plain(0xa3392a);
  const face: Profile = [
    [0.05, 0],
    [0, 0],
  ];
  const mark = (x: number, reading: number, radius: number, shell: Shell, paint: Painter): void => {
    const angle = needleAngle(reading);
    batch.add(
      shell,
      place(
        x - Math.sin(angle) * radius,
        DIAL_Y + Math.cos(angle) * radius,
        DIAL_FACE_Z + 0.0004,
        0,
        0,
        angle,
      ),
      paint,
    );
  };
  for (const x of BOTTLE_X) {
    batch.add(turned(face, 28), place(x, DIAL_Y, DIAL_FACE_Z, Math.PI / 2), enamel);
    for (let i = 0; i <= 10; i += 1) {
      const major = i % 5 === 0;
      const length = major ? 0.011 : 0.007;
      mark(
        x,
        i / 10,
        0.0465 - length / 2,
        block(major ? 0.0028 : 0.0017, length, 0.0012, 0.0003),
        ink,
      );
    }
    // Low-pressure zone, first fifth of the scale.
    for (let i = 0; i < 6; i += 1) {
      mark(x, 0.02 + i * 0.033, 0.031, block(0.0052, 0.003, 0.0012, 0.0003), warning);
    }
  }
  return batch.build();
}

function buildFrost(noise: Noise, random: Random): BufferGeometry {
  const batch = new Batch();
  const paint = ice(noise);
  const direction = new Vector3(...RELIEF_DIRECTION);
  const across = new Vector3(0, 1, 0).cross(direction).normalize();
  const above = new Vector3().crossVectors(direction, across);
  const centre = new Vector3();
  const clump = (radius: number): void => {
    const size = new Vector3(
      radius * (0.75 + random() * 0.5),
      radius * (0.6 + random() * 0.4),
      radius * (0.75 + random() * 0.5),
    );
    const spin = new Quaternion().setFromEuler(
      new Euler(random() * TAU, random() * TAU, random() * TAU),
    );
    batch.add(iceClump(noise, random() * 40), new Matrix4().compose(centre, spin, size), paint);
  };
  for (const x of BOTTLE_X) {
    for (let i = 0; i < 6; i += 1) {
      const angle = ((i + random() * 0.7) / 6) * TAU;
      centre.set(
        x - 0.056 - random() * 0.012,
        OUTLET_Y + Math.cos(angle) * 0.0135,
        Math.sin(angle) * 0.0135,
      );
      clump(0.0075);
    }
    for (let i = 0; i < 4; i += 1) {
      const angle = ((i + random() * 0.7) / 4) * TAU;
      centre.set(x + Math.cos(angle) * 0.036, 1.037, Math.sin(angle) * 0.036);
      clump(0.0072);
    }
    // Rime behind the relief mouth, never in front of it.
    const outlet = reliefOutlet(x);
    for (let i = 0; i < 4; i += 1) {
      const angle = ((i + random() * 0.7) / 4) * TAU;
      centre
        .set(outlet[0], outlet[1], outlet[2])
        .addScaledVector(direction, -0.009)
        .addScaledVector(across, Math.cos(angle) * 0.0075)
        .addScaledVector(above, Math.sin(angle) * 0.0075);
      clump(0.0042);
    }
  }
  return batch.build();
}

/** Lays links hook to hook around the front of one bottle, resting in a slight sag. */
function layChain(out: Matrix4[], bottleX: number, height: number, random: Random): void {
  const arc = Math.PI * CHAIN_RADIUS;
  const total = arc + CHAIN_LEAD * 2;
  const pitch = 2 * (LINK_RADIUS - LINK_WIRE) * LINK_STRETCH;
  const count = Math.floor(total / pitch);
  const stretch = new Vector3(LINK_STRETCH, 1, 1);
  const up = new Vector3(0, 1, 0);
  for (let link = 0; link < count; link += 1) {
    const along = ((link + 0.5) * total) / count;
    const tangent = new Vector3();
    const spot = new Vector3();
    if (along < CHAIN_LEAD) {
      spot.set(bottleX - CHAIN_RADIUS, 0, along - CHAIN_LEAD);
      tangent.set(0, 0, 1);
    } else if (along < CHAIN_LEAD + arc) {
      const angle = (along - CHAIN_LEAD) / CHAIN_RADIUS;
      spot.set(
        bottleX - Math.cos(angle) * CHAIN_RADIUS,
        0,
        Math.sin(angle) * CHAIN_RADIUS,
      );
      tangent.set(Math.sin(angle), 0, Math.cos(angle));
    } else {
      spot.set(bottleX + CHAIN_RADIUS, 0, CHAIN_LEAD + arc - along);
      tangent.set(0, 0, -1);
    }
    const balance = (along / total) * 2 - 1;
    spot.y = height - CHAIN_SAG * (1 - balance * balance);
    tangent.y = (4 * CHAIN_SAG * balance) / total;
    tangent.normalize();
    const side = new Vector3().crossVectors(tangent, up).normalize();
    const lift = new Vector3().crossVectors(side, tangent);
    // Neighbouring links lie at right angles, each at 45 degrees to the bottle.
    const roll = (link % 2 === 0 ? 1 : -1) * (Math.PI / 4) + (random() - 0.5) * 0.12;
    const width = lift.multiplyScalar(Math.cos(roll)).addScaledVector(side, Math.sin(roll));
    const axis = new Vector3().crossVectors(tangent, width);
    out.push(new Matrix4().makeBasis(tangent, width, axis).setPosition(spot).scale(stretch));
  }
}

function buildNeedle(): BufferGeometry {
  const ink = plain(0x171b1e);
  const outline: readonly (readonly [number, number])[] = [
    [0, 0.043],
    [0.0042, 0],
    [0.0026, -0.014],
    [-0.0026, -0.014],
    [-0.0042, 0],
  ];
  const half = 0.001;
  const blade = emptyShell();
  pushFacet(blade, outline.map(([x, y]): Point => [x, y, half]), 0);
  pushFacet(blade, outline.map(([x, y]): Point => [x, y, -half]), 0);
  outline.forEach(([x, y], i) => {
    const [nx, ny] = need(outline, (i + 1) % outline.length);
    pushFacet(blade, [[x, y, -half], [nx, ny, -half], [nx, ny, half], [x, y, half]], 0);
  });
  return new Batch()
    .add(blade, new Matrix4(), ink)
    .strut([0, 0, -0.0015], [0, 0, 0.003], 0.0075, 12, ink)
    .build();
}

function buildCap(): BufferGeometry {
  const paint = plain(0xb08640);
  const crown: Profile = [
    [0, 0],
    [0.015, 0],
    [0.0165, 0.003],
    [0.0165, 0.012],
    [0.013, 0.016],
    [0, 0.0165],
  ];
  return new Batch()
    .add(turned(crown, 14), new Matrix4(), paint)
    .strut([0, -0.014, 0], [0, 0.002, 0], 0.006, 8, paint)
    .build();
}

function surface(metalness: number, roughness: number): MeshStandardMaterial {
  // White base: the painted vertex colours carry the hue.
  return new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness, roughness });
}

// Prop -----------------------------------------------------------------------

export function oxygenCradle(seed: number): OxygenCradle {
  const bits = seedBits(seed);
  const random = createRandom(bits);
  const noise = createNoise(bits);

  const group = new Group();
  group.name = 'oxygen-cradle';
  const meshes: Mesh[] = [];
  const instanced: InstancedMesh[] = [];

  const mount = (mesh: Mesh, name: string, castShadow: boolean): void => {
    mesh.name = `oxygen-cradle:${name}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = name !== 'vapour';
    // Every child sits at the group's origin, so its local matrix never changes.
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
    group.add(mesh);
  };
  const mountInstances = (
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
    name: string,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    instanced.push(mesh);
    mount(mesh, name, false);
    return mesh;
  };

  const titaniumPaint = weathered(noise, 0x929ca3, 0x5b5148, 0.55);
  const brassPaint = weathered(noise, 0xbd9148, 0x566b57, 0.6);
  const brass = surface(0.72, 0.4);
  mount(new Mesh(buildTitanium(titaniumPaint), surface(0.6, 0.48)), 'titanium', true);
  mount(new Mesh(buildBrass(brassPaint, random), brass), 'brass', true);
  mount(new Mesh(buildBottles(noise, random), surface(0.26, 0.36)), 'bottles', true);
  mount(new Mesh(buildHoses(braid(noise)), surface(0.5, 0.5)), 'hoses', true);
  mount(new Mesh(buildRubber(plain(0x24292c)), surface(0, 0.88)), 'rubber', false);
  mount(new Mesh(buildDials(), surface(0, 0.6)), 'dials', false);
  mount(new Mesh(buildFrost(noise, random), surface(0, 0.94)), 'frost', false);

  // Chains: static instances.
  const links: Matrix4[] = [];
  for (const x of BOTTLE_X) {
    for (const y of CHAIN_ROWS) layChain(links, x, y, random);
  }
  const linkGeometry = new Batch()
    .add(
      absorbed(new TorusGeometry(LINK_RADIUS, LINK_WIRE, 4, 8)),
      new Matrix4(),
      plain(0x99a1a5),
    )
    .build();
  const chains = mountInstances(linkGeometry, surface(0.75, 0.42), links.length, 'chains');
  links.forEach((matrix, i) => chains.setMatrixAt(i, matrix));
  chains.computeBoundingSphere();

  // Needles, relief caps and vapour: pooled instances moved by `tick`. Their
  // culling spheres are fixed and cover the whole range of motion.
  const needles = mountInstances(buildNeedle(), surface(0.1, 0.5), BOTTLE_COUNT, 'needles');
  needles.instanceMatrix.setUsage(DynamicDrawUsage);
  needles.boundingSphere = new Sphere(new Vector3(0, DIAL_Y, NEEDLE_Z), 0.33);
  const caps = mountInstances(buildCap(), brass, BOTTLE_COUNT, 'relief-caps');
  caps.instanceMatrix.setUsage(DynamicDrawUsage);
  caps.boundingSphere = new Sphere(new Vector3(RELIEF_OFFSET_X, 1.11, 0), 0.31);

  const puffGeometry = new SphereGeometry(1, 10, 7);
  puffGeometry.deleteAttribute('uv');
  // A four-component instanced colour gives each puff its own alpha using only
  // stock Three shaders.
  const puffColor = new InstancedBufferAttribute(new Float32Array(PUFF_COUNT * 4), 4);
  puffColor.setUsage(DynamicDrawUsage);
  puffGeometry.setAttribute('color', puffColor);
  const puffMaterial = surface(0, 1);
  puffMaterial.transparent = true;
  puffMaterial.depthWrite = false;
  const vapour = mountInstances(puffGeometry, puffMaterial, PUFF_COUNT, 'vapour');
  vapour.instanceMatrix.setUsage(DynamicDrawUsage);
  vapour.boundingSphere = new Sphere(new Vector3(0.09, 1.12, 0.07), 0.42);
  vapour.visible = false;

  // Seeded behaviour, fixed for the life of the prop.
  const stiffness = new Float64Array(BOTTLE_COUNT);
  const tremorPhase = new Float64Array(BOTTLE_COUNT);
  const cyclePeriod = new Float64Array(BOTTLE_COUNT);
  const cyclePhase = new Float64Array(BOTTLE_COUNT);
  const outletSpot = new Float64Array(BOTTLE_COUNT * 3);
  const puffBirth = new Float64Array(PUFF_COUNT);
  const puffLife = new Float64Array(PUFF_COUNT);
  const puffSize = new Float64Array(PUFF_COUNT);
  const puffTravel = new Float64Array(PUFF_COUNT * 3);

  // Mutable state, preallocated.
  const reading = new Float64Array(BOTTLE_COUNT);
  const velocity = new Float64Array(BOTTLE_COUNT);
  const shownReading = new Float64Array(BOTTLE_COUNT).fill(Number.NaN);
  const shownLift = new Float64Array(BOTTLE_COUNT);
  const needleArray = needles.instanceMatrix.array;
  const capArray = caps.instanceMatrix.array;
  const puffArray = vapour.instanceMatrix.array;
  const puffColorArray = puffColor.array;

  BOTTLE_X.forEach((x, i) => {
    needles.setMatrixAt(i, place(x, DIAL_Y, NEEDLE_Z));
    caps.setMatrixAt(i, place(x + RELIEF_OFFSET_X, CAP_Y, 0));
    outletSpot.set(reliefOutlet(x), i * 3);
    stiffness[i] = 6 + random() * 1.5;
    tremorPhase[i] = random() * TAU;
    // Every puff dies within 2.3 s, well before the shortest cycle ends.
    const period = 3.6 + random() * 1.2;
    cyclePeriod[i] = period;
    cyclePhase[i] = (period * i) / BOTTLE_COUNT + random() * 0.35;
    for (let k = 0; k < PUFFS_PER_VALVE; k += 1) {
      const puff = i * PUFFS_PER_VALVE + k;
      const reach = 0.062 + random() * 0.02;
      puffBirth[puff] = k * PUFF_SPACING + random() * 0.05;
      puffLife[puff] = 0.9 + random() * 0.3;
      puffSize[puff] = 0.85 + random() * 0.3;
      for (let axis = 0; axis < 3; axis += 1) {
        const heading = need(RELIEF_DIRECTION, axis) + (random() - 0.5) * 0.2;
        puffTravel[puff * 3 + axis] = heading * reach;
      }
      puffColorArray.set([0.72, 0.8, 0.85, 0], puff * 4);
    }
  });

  let disposed = false;
  let primed = false;
  let lastClock = 0;
  let lastFill = 0;
  let work = 0;
  let still = false;
  let stillDuty = 0;
  let needlesMoved = false;
  let capsMoved = false;
  let vapourShows = false;

  const poseNeedle = (i: number, value: number): void => {
    const shown = clamp(value, NEEDLE_MIN, NEEDLE_MAX);
    if (Math.abs(shown - need(shownReading, i)) <= 1e-7) return;
    shownReading[i] = shown;
    const angle = needleAngle(shown);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const o = i * 16;
    needleArray[o] = c;
    needleArray[o + 1] = s;
    needleArray[o + 4] = -s;
    needleArray[o + 5] = c;
    needlesMoved = true;
  };

  /** Poses one relief valve and its puffs `moment` seconds into its cycle. */
  const poseRelief = (i: number, moment: number, strength: number, flutter: number): void => {
    const open =
      smooth(0, OPEN_SECONDS, moment) *
      (1 - smooth(VENT_SECONDS, VENT_SECONDS + CLOSE_SECONDS, moment));
    const lift = CAP_LIFT * strength * open * (1 - flutter);
    if (lift !== need(shownLift, i)) {
      shownLift[i] = lift;
      capArray[i * 16 + 13] = CAP_Y + lift;
      capsMoved = true;
    }

    for (let k = 0; k < PUFFS_PER_VALVE; k += 1) {
      const puff = i * PUFFS_PER_VALVE + k;
      const q = clamp01((moment - need(puffBirth, puff)) / need(puffLife, puff));
      const fade = 1 - q;
      const alpha = PUFF_ALPHA * strength * Math.min(1, q / 0.12) * fade * Math.sqrt(fade);
      const alive = alpha > 0;
      // Fast at the mouth, slowed by drag, then buoyant.
      const travel = alive ? (1 - Math.exp(-2.6 * q)) / (1 - Math.exp(-2.6)) : 0;
      const rise = alive ? 0.034 * q * q : 0;
      const radius = alive
        ? (0.005 + 0.015 * Math.sqrt(q)) * need(puffSize, puff) * (0.6 + 0.4 * strength)
        : 0;
      const o = puff * 16;
      const spot = i * 3;
      const way = puff * 3;
      puffArray[o] = radius;
      puffArray[o + 5] = radius;
      puffArray[o + 10] = radius;
      puffArray[o + 12] = need(outletSpot, spot) + need(puffTravel, way) * travel;
      puffArray[o + 13] = need(outletSpot, spot + 1) + need(puffTravel, way + 1) * travel + rise;
      puffArray[o + 14] = need(outletSpot, spot + 2) + need(puffTravel, way + 2) * travel;
      puffColorArray[puff * 4 + 3] = alpha;
      if (alive) vapourShows = true;
    }
  };

  /** Uploads only the buffers whose content changed. */
  const publish = (): void => {
    if (needlesMoved) needles.instanceMatrix.needsUpdate = true;
    if (capsMoved) caps.instanceMatrix.needsUpdate = true;
    if (vapourShows || vapour.visible) {
      vapour.instanceMatrix.needsUpdate = true;
      puffColor.needsUpdate = true;
    }
    vapour.visible = vapourShows;
    needlesMoved = false;
    capsMoved = false;
    vapourShows = false;
  };

  /**
   * Exact solution of a damped spring held at a constant target, so the needle
   * follows the same path whatever the frame rate.
   */
  const settleNeedle = (i: number, target: number, elapsed: number): void => {
    const omega = need(stiffness, i);
    const decay = NEEDLE_DAMPING * omega;
    const swing = omega * Math.sqrt(1 - NEEDLE_DAMPING * NEEDLE_DAMPING);
    const offset = need(reading, i) - target;
    const speed = need(velocity, i);
    const envelope = Math.exp(-decay * elapsed);
    const c = Math.cos(swing * elapsed);
    const s = Math.sin(swing * elapsed);
    const nextOffset = envelope * (offset * c + ((speed + decay * offset) / swing) * s);
    const nextSpeed =
      envelope * (speed * c - ((decay * speed + omega * omega * offset) / swing) * s);
    const settled = Math.abs(nextOffset) < 1e-6 && Math.abs(nextSpeed) < 1e-6;
    reading[i] = settled ? target : target + nextOffset;
    velocity[i] = settled ? 0 : nextSpeed;
  };

  const adopt = (fill: number, duty: number): void => {
    reading.fill(fill);
    velocity.fill(0);
    work = duty;
  };

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const usable = Number.isFinite(seconds) && Math.abs(seconds) <= MAX_CLOCK;
    const clock = usable ? seconds : lastClock;
    const elapsed = primed ? clamp(clock - lastClock, 0, MAX_STEP) : 0;
    lastClock = clock;
    const previousFill = lastFill;
    if (Number.isFinite(fill)) lastFill = clamp01(fill);
    const duty = Number.isFinite(activity) ? clamp01(activity) : 0;

    if (reduced) {
      if (still && lastFill === previousFill && duty === stillDuty) return;
      still = true;
      stillDuty = duty;
      primed = true;
      adopt(lastFill, duty);
      const strength = duty * clamp01(lastFill / PRESSURE_GATE);
      for (let i = 0; i < BOTTLE_COUNT; i += 1) {
        poseNeedle(i, lastFill);
        poseRelief(i, STILL_MOMENT, strength, 0);
      }
      publish();
      return;
    }

    still = false;
    if (primed) {
      const stride = WORK_RATE * elapsed;
      work += clamp(duty - work, -stride, stride);
      for (let i = 0; i < BOTTLE_COUNT; i += 1) settleNeedle(i, lastFill, elapsed);
    } else {
      primed = true;
      adopt(lastFill, duty);
    }

    for (let i = 0; i < BOTTLE_COUNT; i += 1) {
      const value = need(reading, i);
      const strength = work * clamp01(value / PRESSURE_GATE);
      const phase = need(tremorPhase, i);
      const tremor =
        strength *
        (0.0045 * Math.sin(clock * 9.1 + phase) + 0.0025 * Math.sin(clock * 23.7 + phase * 2));
      poseNeedle(i, value + tremor);

      const period = need(cyclePeriod, i);
      const turn = (clock + need(cyclePhase, i)) % period;
      const moment = turn < 0 ? turn + period : turn;
      poseRelief(i, moment, strength, 0.07 * (1 + Math.sin(clock * 31 + phase)));
    }
    publish();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Detached first: a group left in the scene cannot upload freed buffers again.
    group.remove(...meshes);
    for (const mesh of instanced) mesh.dispose();
    const materials = new Set<{ dispose(): void }>();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      const owned = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of owned) materials.add(material);
    }
    for (const material of materials) material.dispose();
  };

  // A coherent empty and idle pose before the first tick.
  for (let i = 0; i < BOTTLE_COUNT; i += 1) {
    poseNeedle(i, 0);
    poseRelief(i, 0, 0, 0);
  }
  publish();

  return { group, tick, dispose };
}
